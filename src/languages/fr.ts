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
        billCreated: ({sender}) => `a créé cette facture au nom de ${sender}`,
        billSubmitted: ({receiver}) => `a envoyé cette facture à ${receiver}`,
        invoiceCreated: ({sender}) => `a créé cette facture au nom de ${sender}`,
        invoiceSubmitted: ({receiver}) => `a envoyé cette facture à ${receiver}`,
    },
    common: {
        durationDays: ({count}: {count: number}) => ({
            one: `${count} jour`,
            other: `${count} jours`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: `${count} heure`,
            other: `${count} heures`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: `${count} minute`,
            other: `${count} minutes`,
        }),
        count: 'Nombre',
        cancel: 'Annuler',
        dismiss: 'Fermer',
        resizeColumn: ({columnName}: {columnName: string}) => `Redimensionner la colonne ${columnName}`,
        resizePanel: 'Redimensionner le panneau',
        widthInPixels: ({width}: {width: number}) => `${width} pixels`,
        proceed: 'Continuer',
        unshare: 'Arrêter le partage',
        yes: 'Oui',
        no: 'Non',
        approve: 'Approuver',
        deny: 'Refuser',
        dontChange: 'Ne pas modifier',
        ok: 'OK',
        notNow: 'Pas maintenant',
        noThanks: 'Non merci',
        learnMore: 'En savoir plus',
        buttonConfirm: 'Compris',
        name: 'Nom',
        attachment: 'Pièce jointe',
        attachments: 'Pièces jointes',
        center: 'Centrer',
        resetMapToNorth: 'Réorienter la carte vers le nord',
        from: 'De',
        to: 'À',
        in: 'Dans',
        optional: 'Facultatif',
        new: 'Nouveau',
        newFeature: 'Nouvelle fonctionnalité',
        beta: 'Bêta',
        search: 'Rechercher',
        reports: 'Notes de frais',
        spend: 'Dépenses',
        insights: 'Analyses',
        find: 'Rechercher',
        searchWithThreeDots: 'Rechercher...',
        next: 'Suivant',
        previous: 'Précédent',
        goBack: 'Retour',
        create: 'Créer',
        add: 'Ajouter',
        resend: 'Renvoyer',
        save: 'Enregistrer',
        select: 'Sélectionner',
        deselect: 'Désélectionner',
        selectMultiple: 'Sélection multiple',
        saveChanges: 'Enregistrer les modifications',
        submit: 'Soumettre',
        submitAnyway: 'Soumettre quand même',
        approveAnyway: 'Approuver quand même',
        markAsDone: 'Marquer comme terminé',
        markAsDoneAnyway: 'Marquer comme terminé quand même',
        submitted: 'Soumis',
        markedAsDoneStatus: 'Marqué comme terminé',
        rotate: 'Pivoter',
        zoom: 'Zoom',
        password: 'Mot de passe',
        securityCode: 'Code de sécurité',
        digits: 'chiffres',
        twoFactorCode: 'Code à deux facteurs',
        workspaces: 'Espaces de travail',
        home: 'Accueil',
        inbox: 'Boîte de réception',
        yourReviewIsRequired: 'Votre révision est requise',
        actionBadge: {
            submit: 'Soumettre',
            approve: 'Approuver',
            pay: 'Payer',
            fix: 'Corriger',
            task: 'Tâche',
            add: 'Ajouter',
        },
        success: 'Réussi',
        group: 'Groupe',
        profile: 'Profil',
        referral: 'Parrainage',
        payments: 'Paiements',
        approvals: 'Approbations',
        wallet: 'Portefeuille',
        preferences: 'Préférences',
        view: 'Afficher',
        review: (amount?: string) => `Examiner${amount ? ` ${amount}` : ''}`,
        not: 'Non',
        signIn: 'Se connecter',
        signInWithGoogle: 'Se connecter avec Google',
        signInWithApple: 'Se connecter avec Apple',
        signInWith: 'Se connecter avec',
        continue: 'Continuer',
        firstName: 'Prénom',
        lastName: 'Nom de famille',
        scanning: 'Analyse en cours',
        analyzing: 'Analyse en cours...',
        thinking: 'Concierge réfléchit...',
        agentThinking: 'Réflexion en cours…',
        addCardTermsOfService: 'Conditions d’utilisation d’Expensify',
        perPerson: 'par personne',
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `${count} nuit • ${nightlyRate} par nuit`,
            other: `${count} nuits • ${nightlyRate} par nuit`,
        }),
        phone: 'Téléphone',
        phoneNumber: 'Numéro de téléphone',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: 'E-mail',
        and: 'et',
        or: 'ou',
        details: 'Détails',
        privacy: 'Confidentialité',
        privacyPolicy: 'Politique de confidentialité',
        hidden: 'Masqué',
        visible: 'Visible',
        delete: 'Supprimer',
        archived: 'Archivé',
        contacts: 'Contacts',
        recents: 'Récents',
        close: 'Fermer',
        comment: 'Commentaire',
        download: 'Télécharger',
        downloading: 'Téléchargement',
        uploading: 'Téléversement en cours',
        pin: 'Épingler',
        unPin: 'Détacher',
        back: 'Retour',
        saveAndContinue: 'Enregistrer et continuer',
        settings: 'Paramètres',
        termsOfService: 'Conditions d’utilisation',
        members: 'Membres',
        invite: 'Inviter',
        here: 'ici',
        date: 'Date',
        dob: 'Date de naissance',
        currentYear: 'Année en cours',
        currentMonth: 'Mois en cours',
        todayDateLabel: (date: string) => `${date}, aujourd’hui`,
        ssnLast4: '4 derniers chiffres du N° de sécu',
        ssnFull9: '9 chiffres complets du SSN',
        addressLine: (lineNumber: number) => `Adresse ligne ${lineNumber}`,
        personalAddress: 'Adresse personnelle',
        companyAddress: 'Adresse de l’entreprise',
        noPO: 'Pas de boîtes postales ni d’adresses de dépôt de courrier, s’il vous plaît.',
        city: 'Ville',
        state: 'État',
        streetAddress: 'Adresse (rue)',
        stateOrProvince: 'État / Province',
        country: 'Pays',
        zip: 'Code postal',
        zipPostCode: 'Code postal',
        whatThis: 'Qu’est-ce que c’est ?',
        iAcceptThe: 'J’accepte les',
        acceptTermsAndPrivacy: `J’accepte les <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Conditions d’utilisation d’Expensify</a> et la <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Politique de confidentialité</a>`,
        acceptTermsAndConditions: `J’accepte les <a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">conditions générales</a>`,
        acceptTermsOfService: `J’accepte les <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Conditions d’utilisation d’Expensify</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: 'Vous ne pouvez pas exporter un rapport vide.',
            other: () => 'Vous ne pouvez pas exporter des rapports vides.',
        }),
        remove: 'Supprimer',
        admin: 'Administrateur',
        owner: 'Responsable',
        dateFormat: 'AAAA-MM-JJ',
        calendarOpened: 'calendrier ouvert',
        dialogOpened: 'dialogue',
        send: 'Envoyer',
        na: 'N/D',
        noResultsFound: 'Aucun résultat trouvé',
        noResultsFoundMatching: (searchString: string) => `Aucun résultat trouvé correspondant à « ${searchString} »`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `Suggestions disponibles pour « ${searchString} ».` : 'Suggestions disponibles.'),
        recentDestinations: 'Destinations récentes',
        timePrefix: "C'est",
        conjunctionFor: 'pour',
        todayAt: "Aujourd'hui à",
        tomorrowAt: 'Demain à',
        yesterdayAt: 'Hier à',
        conjunctionAt: 'à',
        conjunctionTo: 'à',
        genericErrorMessage: 'Oups... une erreur s’est produite et votre requête n’a pas pu être effectuée. Veuillez réessayer plus tard.',
        genericErrorMessageWithoutRetry: 'Oups... une erreur s’est produite et votre requête n’a pas pu être effectuée.',
        percentage: 'Pourcentage',
        converted: 'Converti',
        error: {
            invalidAmount: 'Montant invalide',
            acceptTerms: 'Vous devez accepter les Conditions d’utilisation pour continuer',
            phoneNumber: `Veuillez saisir un numéro de téléphone complet
(p. ex. ${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER})`,
            fieldRequired: 'Ce champ est obligatoire',
            requestModified: 'Cette demande est en cours de modification par un autre membre',
            characterLimitExceedCounter: (length: number, limit: number) => `Limite de caractères dépassée (${length}/${limit})`,
            dateInvalid: 'Veuillez sélectionner une date valide',
            invalidDateShouldBeFuture: 'Veuillez choisir aujourd’hui ou une date future',
            invalidTimeShouldBeFuture: 'Veuillez choisir une heure au moins une minute plus tard',
            invalidCharacter: 'Caractère non valide',
            invalidField: (fieldName) => `Champ invalide : ${fieldName}`,
            enterMerchant: 'Saisissez un nom de commerçant',
            enterAmount: 'Saisir un montant',
            missingMerchantName: 'Nom du commerçant manquant',
            missingAmount: 'Montant manquant',
            missingDate: 'Date manquante',
            enterDate: 'Saisissez une date',
            invalidTimeRange: 'Veuillez saisir une heure au format 12 heures (par ex. 2:30 PM)',
            pleaseCompleteForm: 'Veuillez remplir le formulaire ci-dessus pour continuer',
            pleaseSelectOne: 'Veuillez sélectionner une option ci-dessus',
            invalidRateError: 'Veuillez saisir un taux valide',
            lowRateError: 'Le taux ne peut pas être négatif',
            email: 'Veuillez saisir une adresse e-mail valide',
            login: 'Une erreur s’est produite lors de la connexion. Veuillez réessayer.',
        },
        comma: 'virgule',
        semicolon: 'point-virgule',
        please: "S'il vous plaît",
        contactUs: 'Contactez-nous',
        pleaseEnterEmailOrPhoneNumber: 'Veuillez saisir une adresse e-mail ou un numéro de téléphone',
        fixTheErrors: 'corrigez les erreurs',
        inTheFormBeforeContinuing: 'dans le formulaire avant de continuer',
        confirm: 'Confirmer',
        reset: 'Réinitialiser',
        done: 'Terminé',
        more: 'Plus',
        other: 'Autre',
        debitCard: 'Carte de débit',
        bankAccount: 'Compte bancaire',
        personalBankAccount: 'Compte bancaire personnel',
        businessBankAccount: 'Compte bancaire professionnel',
        join: 'Rejoindre',
        leave: 'Quitter',
        decline: 'Refuser',
        reject: 'Rejeter',
        transferBalance: 'Transférer le solde',
        enterManually: 'Saisissez-le manuellement',
        message: 'Message',
        leaveThread: 'Quitter la discussion',
        you: 'Vous',
        me: 'moi',
        youAfterPreposition: 'vous',
        your: 'votre',
        conciergeHelp: 'Veuillez contacter Concierge pour obtenir de l’aide.',
        youAppearToBeOffline: 'Vous semblez être hors ligne.',
        thisFeatureRequiresInternet: 'Cette fonctionnalité nécessite une connexion Internet active.',
        attachmentWillBeAvailableOnceBackOnline: 'La pièce jointe sera disponible une fois de retour en ligne.',
        errorOccurredWhileTryingToPlayVideo: 'Une erreur s’est produite lors de la tentative de lecture de cette vidéo.',
        areYouSure: 'Êtes-vous sûr ?',
        verify: 'Vérifier',
        yesContinue: 'Oui, continuer',
        websiteExample: 'p. ex. https://www.expensify.com',
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `par ex. ${zipSampleFormat}` : ''),
        description: 'Description',
        title: 'Titre',
        assignee: 'Attribué',
        with: 'avec',
        shareCode: 'Partager le code',
        share: 'Partager',
        per: 'par',
        mi: 'mile',
        km: 'kilomètre',
        milesAbbreviated: 'mi',
        kilometersAbbreviated: 'km',
        copied: 'Copié !',
        someone: 'Quelqu’un',
        total: 'Total',
        edit: 'Modifier',
        letsDoThis: `Allons-y !`,
        letsStart: `Commençons`,
        showMore: 'Afficher plus',
        showLess: 'Afficher moins',
        plusMore: ({count}: {count: number}) => `+${count} de plus`,
        merchant: 'Commerçant',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Google ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `Rechercher ${merchant} sur Google`,
        change: 'Modifier',
        category: 'Catégorie',
        vendor: 'Fournisseur',
        report: 'Note de frais',
        billable: 'Facturable',
        nonBillable: 'Non refacturable',
        tag: 'Tag',
        violations: 'Infractions',
        receipt: 'Reçu',
        verified: 'Vérifié',
        replace: 'Remplacer',
        distance: 'Distance',
        mile: 'mile',
        miles: 'miles',
        kilometer: 'kilomètre',
        kilometers: 'kilomètres',
        recent: 'Récent',
        all: 'Tout',
        am: 'AM',
        pm: 'PM',
        tbd: 'À déterminer',
        selectCurrency: 'Sélectionner une devise',
        any: 'Toutes',
        anyCurrency: 'N’importe quelle devise',
        selectSymbolOrCurrency: 'Sélectionner un symbole ou une devise',
        card: 'Carte',
        mcc: 'MCC',
        categoryGLCode: 'Code GL de catégorie',
        whyDoWeAskForThis: 'Pourquoi demandons-nous cela ?',
        required: 'Obligatoire',
        automatic: 'Automatique',
        showing: 'Affichage',
        of: 'de',
        default: 'Par défaut',
        update: 'Mettre à jour',
        member: 'Membre',
        auditor: 'Auditeur',
        role: 'Rôle',
        roleCannotBeChanged: (workflowsLinkPage: string) => `Le rôle ne peut pas être modifié car ce membre est un <a href="${workflowsLinkPage}">payeur</a> dans cet espace de travail.`,
        currency: 'Devise',
        groupCurrency: 'Devise du groupe',
        rate: 'Taux',
        emptyLHN: {
            title: 'Youpi ! Tout est à jour.',
            subtitleText1: 'Recherchez une discussion à l’aide de la',
            subtitleText2: 'bouton ci-dessus, ou créez quelque chose en utilisant le',
            subtitleText3: 'bouton ci-dessous.',
            noUnreadChats: 'Aucune discussion non lue',
            noTodos: 'Aucune tâche à faire',
            caughtUp: 'Vous êtes à jour. Bravo !',
            seeAllChats: 'Voir toutes les discussions',
        },
        businessName: 'Nom de l’entreprise',
        clear: 'Effacer',
        type: 'Type',
        reportName: 'Nom de la note de frais',
        action: 'Action',
        expenses: 'Dépenses',
        totalSpend: 'Dépense totale',
        tax: 'Tax',
        shared: 'Partagé',
        drafts: 'Brouillons',
        draft: 'Brouillon',
        finished: 'Terminé',
        upgrade: 'Mettre à niveau',
        downgradeWorkspace: 'Rétrograder l’espace de travail',
        companyID: 'ID de l’entreprise',
        userID: 'ID utilisateur',
        tenantID: 'ID de locataire',
        environmentName: 'Nom de l’environnement',
        clientID: 'ID client',
        clientSecret: 'Secret client',
        disable: 'Désactiver',
        export: 'Exporter',
        initialValue: 'Valeur initiale',
        currentDate: 'Date actuelle',
        value: 'Valeur',
        downloadFailedTitle: 'Échec du téléchargement',
        downloadFailedDescription: 'Votre téléchargement n’a pas pu être terminé. Veuillez réessayer plus tard.',
        filterLogs: 'Filtrer les journaux',
        network: 'Réseau',
        reportID: 'ID de note de frais',
        longReportID: 'ID de note de frais longue',
        withdrawalID: 'ID de retrait',
        transactionID: 'ID de transaction',
        internationalReimbursementIDs: 'ID de remboursement international',
        amountDebited: 'Montant débité',
        amountReimbursed: 'Montant remboursé',
        withdrawalStatus: 'Statut de retrait',
        paidStatus: 'Statut payé',
        bankAccounts: 'Comptes bancaires',
        chooseFile: 'Choisir un fichier',
        chooseFiles: 'Choisir des fichiers',
        dropTitle: 'Déposez-le',
        dropMessage: 'Déposez votre fichier ici',
        ignore: 'Ignorer',
        enabled: 'Activé',
        disabled: 'Désactivé',
        import: 'Importer',
        offlinePrompt: 'Vous ne pouvez pas effectuer cette action pour le moment.',
        outstanding: 'En suspens',
        chats: 'Discussions',
        tasks: 'Tâches',
        unread: 'Non lu',
        sent: 'Envoyé',
        links: 'Liens',
        day: 'jour',
        days: 'jours',
        rename: 'Renommer',
        address: 'Adresse',
        dayAbbreviation: 'j',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: 's',
        skip: 'Ignorer',
        workEmail: 'E-mail professionnel',
        destination: 'Destination',
        subrate: 'Sous-taux',
        perDiem: 'Indemnité journalière',
        validate: 'Valider',
        downloadReport: () => ({
            one: 'Télécharger la note de frais',
            other: 'Télécharger des notes de frais',
        }),
        downloadReceipt: () => ({
            one: 'Télécharger le reçu',
            other: 'Télécharger les reçus',
        }),
        downloadAsCSV: 'Télécharger au format CSV',
        submitViaPDF: 'Soumettre via PDF',
        print: 'Imprimer',
        help: 'Aide',
        collapsed: 'Réduit',
        expand: 'Agrandir',
        expanded: 'Développé',
        expenseReport: 'Note de frais',
        rateOutOfPolicy: 'Taux hors politique',
        leaveWorkspace: 'Quitter l’espace de travail',
        leaveWorkspaceTitle: (workspaceName: string) => `Quitter ${workspaceName} ?`,
        leaveWorkspaceConfirmation: 'Si vous quittez cet espace de travail, vous ne pourrez plus lui soumettre de dépenses.',
        leaveWorkspaceConfirmationAuditor: 'Si vous quittez cet espace de travail, vous ne pourrez plus voir ses notes de frais ni ses paramètres.',
        leaveWorkspaceConfirmationAdmin: 'Si vous quittez cet espace de travail, vous ne pourrez plus gérer ses paramètres.',
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) =>
            `Si vous quittez cet espace de travail, vous serez remplacé dans le flux d’approbation par ${workspaceOwner}, le responsable de l’espace de travail.`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) =>
            `Si vous quittez cet espace de travail, vous serez remplacé en tant qu’exportateur préféré par ${workspaceOwner}, le responsable de l’espace de travail.`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) =>
            `Si vous quittez cet espace de travail, vous serez remplacé en tant que contact technique par ${workspaceOwner}, le responsable de l'espace de travail.`,
        leaveWorkspaceReimburser:
            'Vous ne pouvez pas quitter cet espace de travail en tant que rembourseur. Définissez un nouveau rembourseur dans Espaces de travail > Effectuer ou suivre les paiements, puis réessayez.',
        reimbursable: 'Remboursable',
        nonReimbursable: 'Non remboursable',
        editYourProfile: 'Modifier votre profil',
        comments: 'Commentaires',
        sharedIn: 'Partagé dans',
        unreported: 'Non déclarée',
        invoice: 'Facture',
        expense: 'Dépense',
        chat: 'Discussion',
        task: 'Tâche',
        trip: 'Voyage',
        apply: 'Appliquer',
        status: 'Statut',
        on: 'Activé',
        before: 'Avant',
        after: 'Après',
        range: 'Intervalle',
        reschedule: 'Reprogrammer',
        general: 'Général',
        workspacesTabTitle: 'Espaces de travail',
        headsUp: 'Attention !',
        submitTo: 'Soumettre à',
        forwardTo: 'Transférer à',
        approvalLimit: "Limite d'approbation",
        overLimitForwardTo: 'Transférer si dépassement de limite',
        merge: 'Fusionner',
        none: 'Aucun',
        unstableInternetConnection: 'Connexion Internet instable. Veuillez vérifier votre réseau et réessayer.',
        enableGlobalReimbursements: 'Activer les remboursements globaux',
        corpayPayModalTitle: 'Payer la note de frais',
        corpayPayModalPrompt:
            "Cette personne a un compte bancaire qui n'est pas en USD. Activez les remboursements globaux pour payer la note de frais, ou demandez-lui d'ajouter un compte bancaire en USD.",
        purchaseAmount: "Montant de l'achat",
        convertedAmount: 'Montant converti',
        originalAmount: 'Montant initial',
        frequency: 'Fréquence',
        link: 'Lien',
        pinned: 'Épinglé',
        read: 'Lu',
        copyToClipboard: 'Copier dans le presse-papiers',
        thisIsTakingLongerThanExpected: 'Cela prend plus de temps que prévu...',
        domains: 'Domaines',
        duplicate: 'Dupliquer',
        duplicated: 'Dupliqué',
        duplicateExpense: 'Dépense en double',
        exchangeRate: 'Taux de change',
        reimbursableTotal: 'Total remboursable',
        nonReimbursableTotal: 'Total non remboursable',
        opensInNewTab: 'S’ouvre dans un nouvel onglet',
        locked: 'Verrouillé',
        month: 'Mois',
        week: 'Semaine',
        year: 'Année',
        quarter: 'Trimestre',
        vacationDelegate: 'Délégué de vacances',
        expensifyLogo: 'Logo Expensify',
        concierge: {
            greeting: 'Bonjour, comment puis-je vous aider ?',
            showHistory: 'Afficher l’historique',
            subtitle: 'Votre assistant IA personnel',
            welcomeDescription: 'Concierge peut répondre à vos questions, mettre à jour vos dépenses et plus encore.',
            viewChatHistory: 'Afficher l’historique du chat',
            hideChatHistory: 'Masquer l’historique du chat',
            askNewQuestion: 'Poser une nouvelle question',
            newChat: 'Nouveau chat',
            composerPlaceholders: {
                spendLastMonth: 'Combien ai-je dépensé le mois dernier ?',
                topExpenses: 'Montre-moi mes plus grosses dépenses ce mois-ci',
                spendDrivers: 'Qu’est-ce qui a fait augmenter mes dépenses le trimestre dernier ?',
                travelSpendChange: 'Comment mes dépenses de voyage ont-elles évolué depuis le mois dernier ?',
                topSpender: 'Qui a le plus dépensé ce mois-ci ?',
                missingCategory: 'Quelles dépenses n’ont pas de catégorie ?',
                awaitingApproval: 'Quels rapports attendent mon approbation ?',
                notReimbursed: 'Qu’est-ce qui ne m’a pas encore été remboursé ?',
                unsubmitted: 'Lesquelles de mes dépenses ne sont pas encore soumises ?',
                leftToPay: 'Que reste-t-il à payer ce mois-ci ?',
                createExpense: 'Crée une dépense de 30 $ pour un déjeuner',
                combineExpenses: 'Regroupe toutes mes dépenses ouvertes dans un seul rapport',
                exportPdf: 'Exporte mon dernier rapport en PDF',
                exportCsv: 'Donne-moi un CSV de mes dépenses de plus de 50 $',
            },
        },
        duplicateReport: 'Note de frais en double',
        approver: 'Approbateur',
        goToConcierge: 'Aller à Concierge',
        allSet: 'Tout est prêt !',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `saisir le chiffre ${digitIndex} sur ${totalDigits}`,
        copyOfReportName: (reportName: string) => `Copie de ${reportName}`,
        previousMonth: 'Mois précédent',
        nextMonth: 'Le mois prochain',
        previousYear: 'Année précédente',
        nextYear: 'L’an prochain',
        avatar: 'Avatar',
        currentOfTotal: ({current, total}: {current: number; total: number}) => `${current} sur ${total}`,
        editor: 'Éditeur',
        restrictions: 'Restrictions',
        tryAgain: 'Réessayer',
        tagGLCode: 'Taguer le code GL',
        off: 'Désactivé',
        commuter: 'navetteur',
        noResultsFoundSubtitle: 'Aucun résultat. Veuillez essayer de modifier vos filtres ou votre requête de recherche',
        unableToDisplayChart: 'Impossible d’afficher le graphique',
        webGLNotSupported: 'Votre navigateur ne prend pas en charge WebGL. Veuillez l’activer ou changer de navigateur.',
        webAssemblyNotSupported: 'WebAssembly n’est pas disponible dans votre navigateur. Essayez un autre navigateur pour afficher les graphiques.',
        chartFailedToLoad: 'Le graphique n’a pas pu être chargé. Veuillez actualiser la page et réessayer.',
        apiKey: 'Clé API',
        exportsTo: 'Exports vers',
        shareReport: 'Partager la note de frais',
        reportShared: 'Note de frais partagée',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} jour`,
            other: (count: number) => `${formattedCount ?? count} jours`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} heure`,
            other: (count: number) => `${formattedCount ?? count} heures`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} minute`,
            other: (count: number) => `${formattedCount ?? count} minutes`,
        }),
        amount: 'Montant',
        submitter: 'Déclarant',
        clearField: (fieldName: string) => `Effacer ${fieldName}`,
        previousExpense: 'Dépense précédente',
        nextExpense: 'Dépense suivante',
        previousReport: 'Note de frais précédente',
        nextReport: 'Note de frais suivante',
    },
    socials: {
        podcast: 'Suivez-nous sur Podcast',
        twitter: 'Suivez-nous sur Twitter',
        instagram: 'Suivez-nous sur Instagram',
        facebook: 'Suivez-nous sur Facebook',
        linkedin: 'Suivez-nous sur LinkedIn',
    },
    concierge: {
        hasAnAnswer: 'Concierge a une réponse !',
        collapseReasoning: 'Réduire le raisonnement',
        expandReasoning: 'Développer le raisonnement',
        enableNotifications: {prompt: 'Vous souhaitez être averti lorsque Concierge répond ?', cta: 'Notifier'},
        feedback: {prompt: 'Cela vous a-t-il été utile ?', useful: 'Réponse utile', notUseful: 'Réponse inutile', thanks: 'Merci pour votre retour !'},
    },
    supportalNoAccess: {
        title: 'Pas si vite',
        descriptionWithCommand: (command?: string) =>
            `Vous n’êtes pas autorisé à effectuer cette action lorsque le support est connecté (commande : ${command ?? ''}). Si vous pensez que Success devrait pouvoir effectuer cette action, veuillez démarrer une conversation dans Slack.`,
    },
    lockedAccount: {
        title: 'Compte verrouillé',
        description: 'Vous n’êtes pas autorisé à effectuer cette action, car ce compte a été verrouillé. Veuillez contacter concierge@expensify.com pour connaître les prochaines étapes.',
    },
    location: {
        useCurrent: 'Utiliser la position actuelle',
        notFound: 'Nous n’avons pas pu trouver votre position. Veuillez réessayer ou saisir une adresse manuellement.',
        permissionDenied: 'Il semble que vous ayez refusé l’accès à votre position.',
        please: "S'il vous plaît",
        allowPermission: 'autoriser l’accès à la localisation dans les paramètres',
        tryAgain: 'et réessayez.',
    },
    contact: {
        importContacts: 'Importer des contacts',
        importContactsTitle: 'Importer vos contacts',
        importContactsText: 'Importez les contacts de votre téléphone pour que vos personnes préférées ne soient jamais à plus d’un toucher.',
        importContactsExplanation: 'vos personnes préférées sont toujours à portée de main.',
        importContactsNativeText: 'Plus qu’une étape ! Donnez-nous le feu vert pour importer vos contacts.',
    },
    anonymousReportFooter: {
        logoTagline: 'Rejoindre la discussion.',
    },
    attachmentPicker: {
        cameraPermissionRequired: 'Accès à la caméra',
        expensifyDoesNotHaveAccessToCamera: 'Expensify ne peut pas prendre de photos sans accès à votre appareil photo. Touchez Paramètres pour mettre à jour les autorisations.',
        attachmentError: 'Erreur de pièce jointe',
        errorWhileSelectingAttachment: 'Une erreur s’est produite lors de la sélection d’une pièce jointe. Veuillez réessayer.',
        errorWhileSelectingCorruptedAttachment: 'Une erreur s’est produite lors de la sélection d’une pièce jointe corrompue. Veuillez essayer un autre fichier.',
        errorWhileConvertingImage: 'Nous n’avons pas pu traiter cette image. Veuillez réessayer ou téléverser la photo dans un format différent.',
        takePhoto: 'Prendre une photo',
        retake: 'Reprendre',
        usePhoto: 'Utiliser la photo',
        capturedPhotoPreview: 'Aperçu de la photo',
        photoTakenAnnouncement: 'Photo prise. Choisissez Reprendre ou Utiliser la photo.',
        chooseFromGallery: 'Choisir depuis la galerie',
        chooseDocument: 'Choisir un fichier',
        attachmentTooLarge: 'La pièce jointe est trop volumineuse',
        sizeExceeded: 'La taille de la pièce jointe dépasse la limite de 24 Mo',
        sizeExceededWithLimit: (maxUploadSizeInMB: number) => `La taille de la pièce jointe dépasse la limite de ${maxUploadSizeInMB} Mo`,
        attachmentTooSmall: 'La pièce jointe est trop petite',
        sizeNotMet: 'La taille de la pièce jointe doit être supérieure à 240 octets',
        wrongFileType: 'Type de fichier non valide',
        notAllowedExtension: 'Ce type de fichier n’est pas autorisé. Veuillez essayer un autre type de fichier.',
        folderNotAllowedMessage: 'Le téléversement d’un dossier n’est pas autorisé. Veuillez essayer avec un autre fichier.',
        protectedPDFNotSupported: 'Les PDF protégés par mot de passe ne sont pas pris en charge',
        attachmentImageResized: 'Cette image a été redimensionnée pour l’aperçu. Téléchargez-la pour la résolution complète.',
        attachmentImageTooLarge: 'Cette image est trop volumineuse pour être prévisualisée avant le téléversement.',
        imageDimensionsTooLarge: "Les dimensions de l'image sont trop grandes pour être traitées. Veuillez utiliser une image plus petite.",
        tooManyFiles: (fileLimit: number) => `Vous pouvez téléverser au maximum ${fileLimit} fichiers à la fois.`,
        fileAlreadyAdded: 'Un fichier portant le même nom a déjà été ajouté.',
        sizeExceededWithValue: (maxUploadSizeInMB: number) => `Les fichiers dépassent ${maxUploadSizeInMB} Mo. Veuillez réessayer.`,
        someFilesCantBeUploaded: 'Certains fichiers ne peuvent pas être téléversés',
        sizeLimitExceeded: (maxUploadSizeInMB: number) => `Les fichiers doivent être inférieurs à ${maxUploadSizeInMB} Mo. Les fichiers plus volumineux ne seront pas téléversés.`,
        maxFileLimitExceeded: "Vous pouvez téléverser jusqu'à 30 reçus à la fois. Les reçus supplémentaires ne seront pas téléversés.",
        unsupportedFileType: (fileType: string) => `Les fichiers ${fileType} ne sont pas pris en charge. Seuls les types de fichiers pris en charge seront téléchargés.`,
        learnMoreAboutSupportedFiles: 'En savoir plus sur les formats pris en charge.',
        passwordProtected: 'Les fichiers PDF protégés par mot de passe ne sont pas pris en charge. Seuls les fichiers pris en charge seront téléversés.',
    },
    dropzone: {
        addAttachments: 'Ajouter des pièces jointes',
        addReceipt: 'Ajouter un reçu',
        scanReceipts: 'Scanner les reçus',
        replaceReceipt: 'Remplacer le reçu',
    },
    filePicker: {
        fileError: 'Erreur de fichier',
        errorWhileSelectingFile: 'Une erreur s’est produite lors de la sélection d’un fichier. Veuillez réessayer.',
    },
    connectionComplete: {
        title: 'Connexion terminée',
        supportingText: 'Vous pouvez fermer cette fenêtre et retourner dans l’application Expensify.',
    },
    avatarCropModal: {
        title: 'Modifier la photo',
        description: 'Faites glisser, zoomez et faites pivoter votre image comme vous le souhaitez.',
    },
    composer: {
        noExtensionFoundForMimeType: 'Aucune extension trouvée pour ce type MIME',
        problemGettingImageYouPasted: 'Un problème est survenu lors de la récupération de l’image que vous avez collée',
        commentExceededMaxLength: (formattedMaxLength: string) => `La longueur maximale du commentaire est de ${formattedMaxLength} caractères.`,
        taskTitleExceededMaxLength: (formattedMaxLength: string) => `La longueur maximale du titre de la tâche est de ${formattedMaxLength} caractères.`,
    },
    deeplinkWrapper: {
        launching: 'Lancement d’Expensify',
        expired: 'Votre session a expiré.',
        signIn: 'Veuillez vous reconnecter.',
        notValid: 'Lien invalide.',
        sessionMismatch: 'Le lien sur lequel vous avez cliqué n’est pas valide pour votre session actuelle.',
        switchAccount: {
            title: 'Changer de compte ?',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) =>
                `Vous êtes connecté en tant que ${currentEmail}. Cette action vous connectera plutôt en tant que ${newEmail}.`,
            confirm: 'Changer de compte',
            staySignedIn: 'Ne changez pas de compte',
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: 'Examiner la transaction',
            pleaseReview: 'Veuillez examiner cette transaction',
            requiresYourReview: 'Une transaction par carte Expensify nécessite votre examen ci-dessous.',
            transactionDetails: 'Détails de la transaction',
            deny: 'Refuser',
            approve: 'Approuver',
            denyTransaction: 'Refuser la transaction',
            transactionDenied: 'Transaction refusée',
            transactionApproved: 'Transaction approuvée !',
            areYouSureToDeny: 'Voulez-vous continuer ? La transaction sera refusée si vous fermez cet écran.',
            youCanTryAgainAtMerchantOrReachOut:
                'Vous pouvez réessayer chez le commerçant. Si vous n’êtes pas à l’origine de cette transaction, <concierge-link>contactez Concierge</concierge-link> pour signaler une fraude potentielle.',
            youNeedToTryAgainAtMerchant: 'Cette transaction n’a pas été vérifiée, nous l’avons donc refusée. Vous devrez réessayer auprès du commerçant.',
            goBackToTheMerchant: 'Retournez sur le site du commerçant pour continuer la transaction.',
            attemptedTransaction: 'Transaction tentée',
            transactionFailed: 'Échec de la transaction',
            transactionCouldNotBeCompleted: 'Votre transaction n’a pas pu être effectuée. Veuillez réessayer chez le commerçant.',
            transactionCouldNotBeCompletedReachOut:
                'Votre transaction n’a pas pu être effectuée. Si vous n’êtes pas à l’origine de cette transaction, <concierge-link>contactez Concierge</concierge-link> pour signaler une éventuelle fraude.',
            reviewFailed: 'Échec de l’examen',
            alreadyReviewedSubtitle:
                'Vous avez déjà examiné cette transaction. Veuillez vérifier votre <transaction-history-link>historique des transactions</transaction-history-link> ou contacter <concierge-link>Concierge</concierge-link> pour signaler tout problème.',
        },
        biometricsTest: {
            biometricsTest: 'Test biométrique',
            authenticationSuccessful: 'Authentification réussie',
            successfullyAuthenticatedUsing: (authType?: string) => `Vous vous êtes authentifié avec succès à l’aide de ${authType}.`,
            troubleshootBiometricsStatus: ({status}: {status?: string}) => `Données biométriques (${status})`,
            yourAttemptWasUnsuccessful: 'Votre tentative d’authentification a échoué.',
            youCouldNotBeAuthenticated: 'Vous n’avez pas pu être authentifié',
            areYouSureToReject: 'Voulez-vous vraiment continuer ? La tentative d’authentification sera rejetée si vous fermez cet écran.',
            rejectAuthentication: 'Rejeter l’authentification',
            test: 'Test',
            biometricsAuthentication: 'Authentification biométrique',
            authType: {
                unknown: 'Inconnu',
                none: 'Aucun',
                credentials: 'Identifiants',
                biometrics: 'Biométrie',
                faceId: 'Face ID',
                touchId: 'Touch ID',
                opticId: 'Optic ID',
                passkey: 'Passkey',
            },
            statusNeverRegistered: 'Jamais enregistré',
            statusNotRegistered: 'Non enregistré',
            statusRegisteredThisDevice: 'Enregistré',
            statusRegisteredOtherDevice: () => ({one: 'Un autre appareil enregistré', other: 'Autres appareils enregistrés'}),
        },
        pleaseEnableInSystemSettings: {
            start: 'Veuillez activer la vérification par reconnaissance faciale/empreinte digitale ou définir un code d’accès à l’appareil dans vos',
            link: 'paramètres système',
            end: '.',
        },
        oops: 'Oups, quelque chose s’est mal passé',
        looksLikeYouRanOutOfTime: 'On dirait que votre temps est écoulé ! Veuillez réessayer chez le commerçant.',
        youRanOutOfTime: 'Vous n’avez plus de temps',
        letsVerifyItsYou: 'Vérifions qu’il s’agit bien de vous',
        nowLetsAuthenticateYou: 'Maintenant, procédons à votre authentification…',
        letsAuthenticateYou: 'Authentifions votre identité…',
        verifyYourself: {biometrics: 'Vérifiez votre identité avec votre visage ou votre empreinte digitale', passkeys: 'Vérifiez votre identité avec une clé d’accès'},
        enableQuickVerification: {
            biometrics: 'Activez une vérification rapide et sécurisée à l’aide de votre visage ou de votre empreinte digitale. Aucun mot de passe ni code requis.',
            passkeys: 'Activez une vérification rapide et sécurisée à l’aide d’une clé d’accès. Aucun mot de passe ni code requis.',
        },
        revoke: {
            title: 'Reconnaissance faciale/empreinte digitale et passkeys',
            explanation:
                'La vérification par reconnaissance faciale/empreinte digitale ou par clé d’accès est activée sur un ou plusieurs appareils. La révocation de l’accès exigera un code de sécurité pour la prochaine vérification sur cet appareil.',
            confirmationPrompt: 'Êtes-vous sûr·e ? Vous aurez besoin d’un code de sécurité pour la prochaine vérification sur cet appareil.',
            cta: 'Révoquer l’accès',
            noDevices:
                'Vous n’avez enregistré aucun appareil pour la vérification par reconnaissance faciale/empreinte digitale ou par passkey. Si vous en enregistrez, vous pourrez révoquer cet accès ici.',
            dismiss: 'Compris',
            error: 'La requête a échoué. Réessayez plus tard.',
            revoke: 'Révoquer',
            confirmationPromptAll: 'Êtes-vous sûr·e ? Vous aurez besoin d’un code de sécurité pour la prochaine vérification sur n’importe quel appareil.',
            ctaAll: 'Tout révoquer',
            thisDevice: 'Cet appareil',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: `${displayCount} autre appareil`,
                    other: `${displayCount} autres appareils`,
                };
            },
            confirmationPromptThisDevice: 'Êtes-vous sûr ? Vous aurez besoin d’un code de sécurité pour la prochaine vérification sur cet appareil.',
            confirmationPromptMultiple: 'Vous êtes sûr(e) ? Vous aurez besoin d’un code de sécurité pour la prochaine vérification sur ces appareils.',
        },
        unsupportedDevice: {
            unsupportedDevice: 'Appareil non pris en charge',
            pleaseDownloadMobileApp: `Cette action n'est pas prise en charge sur votre appareil. Veuillez télécharger l'application Expensify depuis l'<a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a> ou le <a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Google Play Store</a> et réessayer.`,
            pleaseUseWebApp: `Cette action n'est pas prise en charge sur votre appareil. Veuillez utiliser l'<a href="${CONST.NEW_EXPENSIFY_URL}">application web Expensify</a> et réessayer.`,
        },
        verificationFailed: 'Échec de la vérification',
        setPin: {didNotShipCard: 'Nous n’avons pas envoyé votre carte. Veuillez réessayer.'},
        revealPin: {couldNotReveal: "Nous n'avons pas pu afficher votre code PIN. Veuillez réessayer."},
        changePin: {didNotChange: "Nous n'avons pas modifié votre code PIN. Veuillez réessayer."},
        addToWallet: {
            failedHeader: "Impossible d'ajouter la carte",
            failedTitle: "Nous n'avons pas pu ajouter votre carte à votre portefeuille",
            failedSubtitle: "Une erreur s'est produite lors de l'ajout de la carte. Si elle se trouve déjà dans votre portefeuille, vous pouvez l'y utiliser.",
        },
        revealCardDetail: {couldNotReveal: 'Nous n’avons pas pu afficher les détails de votre carte. Veuillez réessayer.'},
    },
    validateCodeModal: {
        successfulSignInTitle: Str.dedent(`
            Abracadabra,
            vous êtes connecté !
        `),
        successfulSignInDescription: 'Revenez à votre onglet d’origine pour continuer.',
        title: 'Voici votre code de sécurité',
        description: Str.dedent(`
            Veuillez saisir le code depuis l’app où il a été initialement demandé
        `),
        doNotShare: Str.dedent(`
            Ne partagez votre code avec personne.
            Expensify ne vous le demandera jamais !
        `),
        or: ', ou',
        signInHere: 'connectez-vous simplement ici',
        expiredCodeTitle: 'Code de sécurité expiré',
        expiredCodeDescription: "Retournez sur l'appareil d’origine et demandez un nouveau code",
        successfulNewCodeRequest: 'Code demandé. Veuillez vérifier votre appareil.',
        tfaRequiredTitle: Str.dedent(`
            Authentification à deux facteurs
            requise
        `),
        tfaRequiredDescription: Str.dedent(`
            Veuillez saisir le code d’authentification à deux facteurs
            là où vous essayez de vous connecter.
        `),
        requestOneHere: 'demander une ici.',
    },
    moneyRequestConfirmationList: {
        paidBy: 'Payé par',
        whatsItFor: 'À quoi ça sert ?',
    },
    selectionList: {
        nameEmailOrPhoneNumber: 'Nom, e-mail ou numéro de téléphone',
        findMember: 'Trouver un membre',
        searchForSomeone: 'Rechercher une personne',
        userSelected: (username: string) => `${username} sélectionné`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: 'Soumettez une dépense, parrainez votre équipe',
            subtitleText: 'Vous voulez que votre équipe utilise Expensify, elle aussi ? Soumettez-leur simplement une dépense et nous nous occupons du reste.',
        },
    },
    videoChatButtonAndMenu: {
        tooltip: 'Réserver un appel',
    },
    hello: 'Bonjour',
    phoneCountryCode: '1',
    welcomeText: {
        getStarted: 'Commencez ci-dessous.',
        anotherLoginPageIsOpen: 'Une autre page de connexion est ouverte.',
        anotherLoginPageIsOpenExplanation: 'Vous avez ouvert la page de connexion dans un autre onglet. Veuillez vous connecter depuis cet onglet.',
        welcome: 'Bienvenue !',
        welcomeWithoutExclamation: 'Bienvenue',
        phrase2: 'L’argent parle. Et maintenant que la messagerie et les paiements sont réunis au même endroit, c’est aussi simple.',
        phrase3: 'Vos paiements vous parviennent aussi vite que vous faites passer votre message.',
        enterPassword: 'Veuillez saisir votre mot de passe',
        welcomeNewFace: (login: string) => `${login}, c’est toujours un plaisir de voir un nouveau visage par ici !`,
        welcomeEnterSecurityCode: (login: string) => `Veuillez saisir le code de sécurité envoyé à ${login}. Il devrait arriver d'ici une à deux minutes.`,
    },
    login: {
        hero: {
            header: 'Voyages et dépenses, à la vitesse de la messagerie',
            body: 'Bienvenue dans la nouvelle génération d’Expensify, où vos déplacements et vos dépenses vont plus vite grâce à une messagerie contextuelle en temps réel.',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: 'Continuer la connexion avec l’authentification unique :',
        orContinueWithSecurityCode: 'Vous pouvez également vous connecter avec un code de sécurité',
        useSingleSignOn: 'Utiliser l’authentification unique',
        useSecurityCode: 'Utiliser le code de sécurité',
        launching: 'Lancement en cours...',
        oneMoment: 'Un instant, nous vous redirigeons vers le portail d’authentification unique de votre entreprise.',
    },
    reportActionCompose: {
        dropToUpload: 'Déposez pour téléverser',
        sendAttachment: 'Envoyer la pièce jointe',
        addAttachment: 'Ajouter une pièce jointe',
        writeSomething: 'Écrire quelque chose...',
        blockedFromConcierge: 'La communication est interdite',
        fileUploadFailed: 'Le téléversement a échoué. Le fichier n’est pas pris en charge.',
        localTime: (user: string, time: string) => `Il est ${time} pour ${user}`,
        edited: '(modifié)',
        emoji: 'Émoji',
        collapse: 'Réduire',
        expand: 'Agrandir',
        askConciergeToUpdate: 'Essayez « Mettre à jour une dépense »…',
        askConciergeToCorrect: 'Essayez « Corriger une dépense »...',
        askConciergeForHelp: "Demander de l'aide à Concierge IA…",
    },
    reportActionContextMenu: {
        copyMessage: 'Copier le message',
        copied: 'Copié !',
        copyLink: 'Copier le lien',
        copyURLToClipboard: 'Copier l’URL dans le presse-papiers',
        copyEmailToClipboard: 'Copier l’e-mail dans le presse-papiers',
        markAsUnread: 'Marquer comme non lu',
        markAsRead: 'Marquer comme lu',
        editAction: (action: OnyxInputOrEntry<ReportAction>) => `Modifier ${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? 'dépense' : 'comment'}`,
        deleteAction: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'comment';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Supprimer ${type}`;
        },
        deleteConfirmation: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'comment';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Voulez-vous vraiment supprimer ce ${type} ?${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? ' Toutes les dépenses de ce rapport seront considérées comme non déclarées.' : ''}`;
        },
        onlyVisible: 'Visible uniquement par',
        explain: 'Expliquer',
        explainMessage: 'Veuillez m’expliquer cela.',
        replyInThread: 'Répondre dans le fil',
        joinThread: 'Rejoindre la discussion',
        leaveThread: 'Quitter la discussion',
        copyOnyxData: 'Copier les données Onyx',
        viewAgentZeroTrace: 'Voir la trace AgentZero',
        flagAsOffensive: 'Signaler comme offensant',
        menu: 'Menu',
    },
    emojiReactions: {
        addReactionTooltip: 'Ajouter une réaction',
        reactedWith: 'a réagi avec',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName: string, reportDetailsLink: string) =>
            `Vous avez manqué la fête dans <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>, il n’y a rien à voir ici.`,
        beginningOfChatHistoryDomainRoom: (domainRoom: string) =>
            `Cette discussion inclut tous les membres Expensify du domaine <strong>${domainRoom}</strong>. Utilisez-la pour discuter avec vos collègues, partager des conseils et poser des questions.`,
        beginningOfChatHistoryAdminRoom: (workspaceName: string) =>
            `Cette discussion est avec l’administrateur de <strong>${workspaceName}</strong>. Utilisez-la pour parler de la configuration de l’espace de travail et plus encore.`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName: string) =>
            `Cette discussion inclut tout le monde dans <strong>${workspaceName}</strong>. Utilisez-la pour les annonces les plus importantes.`,
        beginningOfChatHistoryUserRoom: (reportName: string, reportDetailsLink: string) =>
            `Ce salon de discussion est dédié à tout ce qui concerne <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>.`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer: string, invoiceReceiver: string) =>
            `Cette discussion est destinée aux factures entre <strong>${invoicePayer}</strong> et <strong>${invoiceReceiver}</strong>. Utilisez le bouton + pour envoyer une facture.`,
        beginningOfChatHistory: (users: string) => `Cette discussion est avec ${users}.`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName: string, submitterDisplayName: string) =>
            `C’est ici que <strong>${submitterDisplayName}</strong> soumettra des dépenses à <strong>${workspaceName}</strong>. Utilisez simplement le bouton +.`,
        beginningOfChatHistoryPolicyExpenseChatTrack: 'C’est ici que vous suivrez vos dépenses',
        beginningOfChatHistorySelfDM: 'Ceci est votre espace personnel. Utilisez-le pour vos notes, tâches, brouillons et rappels.',
        beginningOfChatHistorySystemDM: 'Bienvenue ! Procédons à la configuration.',
        chatWithAccountManager: 'Discutez avec votre gestionnaire de compte ici',
        askMeAnything: 'Posez-moi vos questions !',
        sayHello: 'Dites bonjour !',
        yourSpace: 'Votre espace',
        welcomeToRoom: (roomName: string) => `Bienvenue dans ${roomName} !`,
        usePlusButton: (additionalText: string) => `Utilisez le bouton + pour ${additionalText} une dépense.`,
        askConcierge: 'Concierge peut répondre aux questions, mettre à jour les dépenses, et plus encore.',
        conciergeSupport: 'Votre agent IA personnel',
        create: 'créer',
        iouTypes: {
            pay: 'payer',
            split: 'diviser',
            submit: 'soumettre',
            track: 'suivre',
            invoice: 'facture',
        },
    },
    adminOnlyCanPost: 'Seuls les administrateurs peuvent envoyer des messages dans ce salon.',
    readOnlyConversation: 'Cette conversation est en lecture seule.',
    reportAction: {
        asCopilot: 'en tant que copilote pour',
        assistedBy: (agentName: string) => `assisté par ${agentName}`,
        humanSupportAgent: 'un agent humain',
        harvestCreatedExpenseReport: (reportUrl: string, reportName: string) =>
            `a créé cette note de frais pour regrouper toutes les dépenses de <a href="${reportUrl}">${reportName}</a> qui n'ont pas pu être soumises à la fréquence que vous avez choisie`,
        createdReportForUnapprovedTransactions: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `a créé cette note de frais pour toutes les dépenses retenues de la note de frais supprimée n°${reportID}`
                : `a créé cette note de frais pour toutes les dépenses retenues provenant de <a href="${reportUrl}">${reportName}</a>`,
    },
    mentionSuggestions: {
        hereAlternateText: 'Notifier tout le monde dans cette conversation',
    },
    newMessages: 'Nouveaux messages',
    latestMessages: 'Derniers messages',
    youHaveBeenBanned: 'Remarque : Vous avez été banni du chat dans ce canal.',
    reportTypingIndicator: {
        isTyping: 'est en train d’écrire...',
        areTyping: 'est en train d’écrire...',
        multipleMembers: 'Plusieurs membres',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: 'Ce salon de discussion a été archivé.',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}: {displayName: string}) => `Cette discussion n’est plus active, car ${displayName} a fermé son compte.`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}: {displayName: string; oldDisplayName: string}) =>
            `Cette discussion n’est plus active, car ${oldDisplayName} a fusionné son compte avec ${displayName}.`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}: {displayName: string; policyName: string; shouldUseYou?: boolean}) =>
            shouldUseYou
                ? `Cette discussion n’est plus active, car <strong>vous</strong> n’êtes plus membre de l’espace de travail ${policyName}.`
                : `Cette discussion n’est plus active, car ${displayName} n’est plus membre de l’espace de travail ${policyName}.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}: {policyName: string}) => `Cette discussion n’est plus active, car ${policyName} n’est plus un espace de travail actif.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}: {policyName: string}) => `Cette discussion n’est plus active, car ${policyName} est un espace de travail archivé.`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}: {policyName: string}) =>
            `Cette discussion n’est plus active, car ${policyName} n’est plus un espace de travail actif.`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: 'Cette réservation est archivée.',
    },
    writeCapabilityPage: {
        label: 'Qui peut publier',
        writeCapability: {
            all: 'Tous les membres',
            admins: 'Administrateurs uniquement',
        },
    },
    supportalSwitcher: {
        title: 'Portail d’assistance vers un autre compte',
        navigationLabel: 'Supportal',
        emailLabel: 'Adresse e-mail',
        reasonLabel: 'Raison de connexion à l’assistance',
        reasonHint: 'Aucun ticket récent trouvé pour ce compte.',
        login: 'Se connecter',
    },
    sidebarScreen: {
        buttonFind: 'Trouver quelque chose...',
        buttonMySettings: 'Mes paramètres',
        fabNewChat: 'Commencer la discussion',
        fabScanReceiptExplained: 'Scanner le reçu',
        chatPinned: 'Discussion épinglée',
        draftedMessage: 'Message rédigé',
        listOfChatMessages: 'Liste des messages de discussion',
        listOfChats: 'Liste des discussions',
        saveTheWorld: 'Sauver le monde',
        tooltip: 'Commencez ici !',
    },
    homePage: {
        toDos: 'Tâches',
        timeSensitiveSection: {
            title: 'Urgent',
            addShippingAddress: {title: 'Nous avons besoin de votre adresse de livraison', subtitle: 'Indiquez une adresse pour recevoir votre Carte Expensify.', cta: 'Ajouter'},
            addPaymentCard: {title: 'Ajoutez une carte de paiement pour continuer à utiliser Expensify', subtitle: 'Compte > Abonnement', cta: 'Ajouter'},
            addBankAccount: {title: 'Ajoutez un compte bancaire pour être remboursé'},
            addDepositAccount: {title: 'Ajoutez un compte bancaire pour recevoir des paiements'},
            activateCard: {title: 'Activer votre Carte Expensify', subtitle: 'Validez votre carte et commencez à dépenser.', cta: 'Activer'},
            confirmDigitalWalletAddition: {
                subtitle: 'Carte Expensify',
            },
            reviewCardFraud: {
                title: 'Examiner une éventuelle fraude sur votre Carte Expensify',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `Examiner ${amount} de fraude potentielle chez ${merchant}`,
                subtitle: 'Carte Expensify',
                cta: 'Examiner',
            },
            ctaFix: 'Corriger',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `Corriger la connexion de la carte d'entreprise ${feedName}` : 'Corriger la connexion de la carte entreprise'),
                defaultSubtitle: 'Espace de travail',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Cartes d'entreprise`,
            },
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `Corriger la connexion ${integrationName}`,
                defaultSubtitle: 'Espace de travail',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Comptabilité`,
            },
            fixPersonalCardConnection: {
                title: ({cardName}: {cardName?: string}) => (cardName ? `Réparer la connexion de la carte personnelle ${cardName}` : 'Corriger la connexion de la carte personnelle'),
                subtitle: 'Portefeuille',
            },
            addHomeAddress: {title: 'Ajoutez votre adresse personnelle pour le suivi des distances', subtitle: 'Compte', cta: 'Ajouter'},
            fixFailedBilling: {title: 'Nous n’avons pas pu débiter votre carte enregistrée', subtitle: 'Abonnement'},
            unlockBankAccount: {
                workspaceTitle: 'Votre compte bancaire professionnel a été verrouillé',
                personalTitle: 'Votre compte bancaire a été verrouillé',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: 'Portefeuille',
            },
            addVirtualCardPersonalDetails: {title: 'Ajoutez vos informations pour voir et commencer à utiliser votre Carte Expensify.', subtitle: 'Carte Expensify', cta: 'Ajouter'},
            enterSignerInfo: {title: 'Informations du signataire requises', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Compte bancaire ${bankAccountLastFour}`},
            payOverdueInvoice: {
                cta: 'Examiner',
                dueSoonTitle: ({date}: {date: string}) => `Payez votre facture avant le ${date} pour éviter une interruption de service`,
                overdueTitle: 'Votre paiement est en retard, veuillez régler votre facture',
            },
            renewSubscription: {
                title: 'Activez le renouvellement automatique pour conserver votre tarif actuel',
                subtitle: ({date}: {date: string}) => `L’abonnement prend fin le ${date}`,
                cta: 'Gérer',
            },
            emailDeliveryFailure: {title: 'Nous ne pouvons pas vous envoyer de notifications par e-mail', subtitle: 'Compte'},
            upgradeNetSuiteConnection: {title: 'Mettre à niveau votre connexion NetSuite'},
            verifyWiseBankAccount: {
                title: 'Vérifier le compte bancaire',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Compte bancaire se terminant par ${bankAccountLastFour}`,
            },
        },
        forYouSection: {
            submit: ({count}: {count: number}) => ({
                one: `Soumettre ${count} note de frais`,
                other: `Soumettre ${count} notes de frais`,
            }),
            approve: ({count}: {count: number}) => ({
                one: `Approuver ${count} note de frais`,
                other: `Approuver ${count} notes de frais`,
            }),
            pay: ({count}: {count: number}) => ({
                one: `Payer ${count} note de frais`,
                other: `Payer ${count} notes de frais`,
            }),
            export: ({count}: {count: number}) => ({
                one: `Exporter ${count} note de frais`,
                other: `Exporter ${count} notes de frais`,
            }),
            begin: 'Commencer',
            emptyStateMessages: {
                thumbsUpStarsTitle: 'C’est terminé !',
                thumbsUpStarsDescription: 'Un grand bravo à vous, restez à l’affût de nouvelles tâches.',
                smallRocketTitle: 'Tout est à jour',
                smallRocketDescription: 'Les prochaines tâches à faire apparaîtront ici.',
                cowboyHatTitle: 'C’est terminé !',
                cowboyHatDescription: 'Toutes les tâches sont maîtrisées, gardez un œil ouvert pour la suite.',
                trophy1Title: 'Rien à afficher',
                trophy1Description: 'Vous y êtes arrivé ! Gardez un œil ouvert pour d’autres tâches.',
                palmTreeTitle: 'Tout est à jour',
                palmTreeDescription: 'Il est temps de se détendre, mais restez à l’affût des futures tâches.',
                fishbowlBlueTitle: 'C’est terminé !',
                fishbowlBlueDescription: 'Nous ferons remonter les futures tâches ici.',
                targetTitle: 'Tout est à jour',
                targetDescription: 'Bravo, vous restez dans la bonne direction. Revenez pour plus de tâches !',
                chairTitle: 'Rien à afficher',
                chairDescription: 'Allez vous détendre, nous listerons les prochaines tâches ici.',
                broomTitle: 'C’est terminé !',
                broomDescription: 'Les tâches sont terminées, mais restez à l’affût de nouvelles tâches.',
                houseTitle: 'Tout est à jour',
                houseDescription: 'Voici votre base pour les prochaines tâches à faire.',
                conciergeBotTitle: 'Rien à afficher',
                conciergeBotDescription: 'Bip bop bip bop, revenez pour plus de tâches !',
                checkboxTextTitle: 'Tout est à jour',
                checkboxTextDescription: 'Cochez vos prochaines tâches à faire ici.',
                flashTitle: 'C’est terminé !',
                flashDescription: 'Nous traiterons vos futures tâches ici.',
                sunglassesTitle: 'Rien à afficher',
                sunglassesDescription: 'Temps de se détendre, mais restez à l’affût de ce qui arrive !',
                f1FlagsTitle: 'Tout est à jour',
                f1FlagsDescription: 'Vous avez terminé toutes les tâches en cours.',
            },
            reviewExpenses: ({count}: {count: number}) => ({
                one: `Examiner ${count} dépense`,
                other: `Examiner ${count} dépenses`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: `Examiner ${count} demande d'administrateur de domaine`,
                other: `Examiner ${count} demandes d'administrateur de domaine`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: 'Approuver 1 demande de fusion de compte',
                other: `Approuver ${count} demandes de fusion de comptes`,
            }),
            reportSubmitted: 'Note de frais soumise',
            reportApproved: 'Note de frais approuvée',
            reportPaid: 'Note de frais payée',
            reportExported: 'Note de frais exportée',
            allDone: 'Tout est fait !',
            allReportsSubmitted: 'Vous avez terminé toutes vos tâches de soumission. Bien joué.',
            allReportsApproved: 'Vous avez terminé toutes vos tâches d’approbation. Bien joué.',
            allReportsPaid: 'Vous avez terminé toutes vos tâches de paiement. Bien joué.',
            allReportsExported: 'Vous avez terminé toutes vos tâches d’exportation. Bien joué.',
        },
        upcomingTravel: 'Voyages à venir',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `Vol vers ${destination}`,
            trainTo: ({destination}: {destination: string}) => `Train pour ${destination}`,
            hotelIn: ({destination}: {destination: string}) => `Hôtel à ${destination}`,
            carRentalIn: ({destination}: {destination: string}) => `Location de voiture à ${destination}`,
            inOneWeek: 'Dans 1 semaine',
            inDays: () => ({one: 'Dans 1 jour', other: (count: number) => `Dans ${count} jours`}),
            today: 'Aujourd’hui',
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: `Essai gratuit : plus que ${count} jour !`,
                other: `Essai gratuit : plus que ${count} jours !`,
            }),
            offer50Body: 'Profitez de 50 % de réduction sur votre première année',
            offer25Body: 'Obtenez 25 % de réduction sur votre première année',
            addCardBody: 'Ajouter une carte de paiement',
            ctaClaim: 'Demande',
            ctaAdd: 'Ajouter une carte',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `Temps restant : ${formattedTime}`,
            timeRemainingDays: () => ({
                one: 'Temps restant : 1 jour',
                other: (pluralCount: number) => `Temps restant : ${pluralCount} jours`,
            }),
        },
        gettingStartedSection: {
            title: 'Premiers pas',
            createWorkspace: 'Créer un espace de travail',
            connectAccounting: ({integrationName}: {integrationName: string}) => `Se connecter à ${integrationName}`,
            connectAccountingDefault: 'Connecter à la comptabilité',
            customizeCategories: 'Personnaliser les catégories comptables',
            linkCompanyCards: 'Lier des cartes d’entreprise',
            issueExpensifyCards: 'Émettre des cartes Expensify',
            issueExpensifyCardsSubtitle: 'Personnalisez les contrôles et simplifiez les dépenses',
            setupRules: 'Configurer les règles de dépense',
            inviteAccountant: 'Inviter votre comptable',
            customizeSpendCategories: 'Personnaliser les catégories de dépenses',
            customizeSpendCategoriesSubText: 'Organiser et classer les dépenses',
            customizeExpenseCategories: 'Personnalisez vos catégories de dépenses',
            customizeExpenseCategoriesSubText: 'Ajoutez les catégories de votre entreprise pour coder vos dépenses',
            linkPersonalCard: 'Lier une carte personnelle',
            linkPersonalCardSubText: 'Importer les dépenses automatiquement',
            configureApprovals: 'Configurer le flux d’approbation',
            begin: 'Commencer',
            done: 'Terminé',
            createWorkspaceSubText: 'Espace de travail prêt pour la configuration',
            connectAccountingSubText: 'Synchronisez votre plan comptable et plus encore',
            customizeCategoriesSubText: 'Ajoutez votre plan comptable',
            inviteAccountantSubText: 'Accélérez la comptabilité de fin de mois',
            linkCompanyCardsSubText: 'Importer automatiquement les dépenses',
            setupRulesSubText: 'Exiger des reçus, signaler les dépenses élevées, et plus encore',
            needHelp: 'Besoin d’aide ?',
            talkToConcierge: 'Parler à Concierge',
            talkToAccountExecutive: 'Parlez à votre chargé de compte',
            forGuidedSetup: 'pour la configuration guidée.',
            configureApprovalsSubText: 'Définir les approbations de notes de frais',
            setupTravel: 'Configurer les déplacements',
            setupTravelSubText: 'Configurer des règles spécifiques aux déplacements',
            addFirstReceipt: 'Ajoutez votre premier reçu',
            addFirstReceiptSubText: 'Scanner ou saisir manuellement un reçu',
            addName: 'Ajoutez votre nom',
            addNameSubText: 'Aidez vos coéquipiers à vous reconnaître dans Expensify.',
            downloadApp: 'Télécharger l’application',
            downloadAppSubText: 'Scannez des reçus, soumettez des dépenses et approuvez des notes de frais où que vous soyez.',
        },
        yourSpend: {
            title: 'Vos dépenses',
            awaitingApproval: 'En attente d’approbation',
            repaidLast30Days: 'Remboursé 30 derniers jours',
        },
        seeMore: ({count}: {count: number}) => `Voir ${count} de plus`,
        recentlyAddedSection: {
            title: 'Ajouté récemment',
            viewAll: 'Afficher toutes les dépenses',
            emptyStateTitle: 'Aucune dépense récente',
            emptyStateMessage: 'Créez-en un ou faites glisser un reçu ici',
        },
        insightsSection: {chartUnavailable: 'Graphique indisponible', notEnoughData: 'Nous n’avons pas encore suffisamment de données pour remplir ce graphique'},
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `Bonjour, ${name}.` : 'Bonjour.'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `Bonjour, ${name}.` : 'Bon après-midi.'),
            goodEvening: ({name}: {name?: string}) => (name ? `Bonsoir, ${name}.` : 'Bonsoir.'),
            inputPlaceholder: 'Demander à Concierge d’analyser vos dépenses ou d’obtenir de l’aide',
            inputPlaceholderMobile: 'Demander n’importe quoi à Concierge',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount) => `${amount} en moyenne`,
            flaggedExpenses: ({formattedCount}) => ({one: `Sur ${formattedCount} dépense`, other: `Sur ${formattedCount} dépenses`}),
            violationCount: ({formattedCount}) => ({one: `${formattedCount} infraction`, other: `${formattedCount} infractions`}),
            timeToSubmit: (time) => `${time} pour soumettre`,
            timeToApprove: (time) => `${time} pour approuver`,
            timeToPay: (time) => `${time} pour payer`,
            vsPreviousPeriod: (change) => `${change} par rapport à la période précédente`,
        },
        tagLevel: (level: string) => `Niveau de tag ${level}`,
        noTaggedExpenses: 'Aucune dépense avec un tag',
        noExpensesForTagLevel: (tagLevelName: string) => `Aucune dépense pour ${tagLevelName} sur cette période.`,
        tagLevelLabel: 'Niveau de tag',
        parent: 'Parent',
        shareOfTotal: 'Part du total (%)',
        viewOnSpend: 'Voir dans Dépenses',
        emptyState: {title: 'Rien à afficher', subtitle: 'Essayez de modifier vos critères ci-dessus'},
        noExpensesState: {
            title: 'Voyez où va votre argent',
            subtitle: 'Une fois que vous aurez des dépenses, vous verrez des tendances de dépenses, les principaux marchands et plus encore.',
        },
        compare: {
            label: 'Comparer',
            previousPeriod: 'Période précédente',
            average: 'Moyenne',
            dayLabel: (day?: number) => (day === undefined ? 'Jour' : `Jour ${day}`),
            weekLabel: (week?: number) => (week === undefined ? 'Semaine' : `Semaine ${week}`),
            monthLabel: (month?: number) => (month === undefined ? 'Mois' : `Mois ${month}`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? 'Trimestre' : `Trimestre ${quarter}`),
            yearLabel: (year?: number) => (year === undefined ? 'Année' : `Année ${year}`),
            increase: (percentage: string) => `En hausse de ${percentage}`,
            decrease: (percentage: string) => `En baisse de ${percentage}`,
            dailyAverage: 'Moyenne quotidienne',
            weeklyAverage: 'Moyenne hebdomadaire',
            monthlyAverage: 'Moyenne mensuelle',
            quarterlyAverage: 'Moyenne trimestrielle',
            yearlyAverage: 'Moyenne annuelle',
            allSpenderAverage: 'Moyenne tous dépensiers',
            allMerchantAverage: 'Moyenne tous marchands',
            allCategoryAverage: 'Moyenne toutes catégories',
            tagAverage: 'Moyenne du tag',
            averageValue: (amount: string) => `${amount} en moyenne`,
            allViolationAverage: 'Moyenne de toutes les infractions',
            noChange: 'Aucun changement',
            percentChange: '% de changement',
            allApproverAverage: 'Moyenne de tous les approbateurs',
            allPayerAverage: 'Moyenne tous payeurs',
            allStageAverage: 'Moyenne toutes étapes',
        },
        compliance: 'Conformité',
        runningTotal: 'Total cumulé',
        futureExpensesNotShown: (amount: string) => `Non affiché : ${amount} en dépenses futures.`,
        violationsTrackedFrom: (date: string) => `Les violations sont suivies à partir du ${date}.`,
        upsellState: {
            title: "Passez à Control pour obtenir plus d'informations",
            subtitle: 'Suivez les tendances de conformité aux politiques de dépenses et signalez les récidivistes.',
            button: 'Passer à Control',
        },
        explain: 'Expliquer',
        explainChartPrompt: (chartTitle: string) => `Expliquez les données dans ${chartTitle}.`,
        violationsOverTime: 'Infractions au fil du temps',
        topViolations: 'Principales infractions',
        violationsBySubmitter: 'Infractions par déclarant',
        violationsByApprover: 'Infractions par l’approbateur',
        viewDetails: 'Afficher les détails',
        viewAll: 'Tout afficher',
        topExpenses: 'Dépenses principales',
        efficiency: 'Efficacité',
        workflowEfficiency: 'Efficacité du flux de travail',
        averageProcessingTime: 'Délai moyen de traitement',
        longestToSubmit: 'Le plus long à soumettre',
        slowestToApprove: 'Plus lent à approuver',
        mostTimeToPay: 'Délai de paiement le plus long',
        share: 'Part de la part totale (%)',
        averageDays: 'Jours en moyenne',
        summary: {
            title: 'Résumé',
            over: (percentage: string) => `${percentage} de plus`,
            under: (percentage: string) => `${percentage} en dessous`,
            versusMerchantAverage: (amount: string) => `${amount} par rapport à la moyenne de ce commerçant`,
            versusMemberAverage: (amount: string) => `${amount} par rapport à la moyenne de ce membre`,
            versusCategoryAverage: (amount: string) => `${amount} par rapport à la moyenne de cette catégorie`,
            versusAverageDay: (amount: string) => `${amount} vs jour moyen`,
            versusAverageWeek: (amount: string) => `${amount} vs semaine moyenne`,
            versusAverageMonth: (amount: string) => `${amount} vs mois moyen`,
            versusAverageQuarter: (amount: string) => `${amount} vs trimestre moyen`,
            moreHistoryNeeded: 'Plus d’historique requis :',
            daysOfHistoryNeeded: (count: number) => `La comparaison moyenne s’affichera après ${count} jours complets d’historique`,
            weeksOfHistoryNeeded: (count: number) => `La comparaison moyenne s’affichera après ${count} semaines complètes d’historique`,
            monthsOfHistoryNeeded: (count: number) => `La comparaison moyenne s'affichera après ${count} mois complets d'historique`,
            quartersOfHistoryNeeded: (count: number) => `La comparaison moyenne s’affichera après ${count} trimestres complets d’historique`,
            periodSpend: (period: string) => `Dépenses de ${period}`,
            dayAverage: (count: number) => `Moyenne sur ${count} jours`,
            weekAverage: (count: number) => `Moyenne sur ${count} semaines`,
            monthAverage: (count: number) => `Moyenne sur ${count} mois`,
            quarterAverage: (count: number) => `Moyenne sur ${count} trimestres`,
            shareOfTotal: 'Part du total',
        },
        generatingAIInsights: 'Génération d’analyses IA...',
        generatingAIInsightsSubtitle: 'Cela ne devrait pas prendre plus d’une minute',
        readingChart: (chartTitle: string) => `Lecture de ${chartTitle}`,
        comparingWithYourAverage: 'Comparaison avec votre moyenne',
        lookingForAnythingUnusual: 'Recherche de toute anomalie',
        writingYourInsights: 'Rédiger vos analyses',
        violationStage: {
            label: 'Infractions de',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: 'Déclarants',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: 'Approbateurs',
            chartTitle: (title: string, stage: string) => `${title} (${stage})`,
        },
        recentHistory: {
            title: 'Historique récent',
            dayAverageFor: (count: number, item: string) => `Moyenne sur ${count} jour(s) pour ${item}`,
            weekAverageFor: (count: number, item: string) => `Moyenne sur ${count} semaines pour ${item}`,
            monthAverageFor: (count: number, item: string) => `Moyenne sur ${count} mois pour ${item}`,
            quarterAverageFor: (count: number, item: string) => `Moyenne sur ${count} trimestres pour ${item}`,
        },
        flaggedExpenses: 'Dépenses signalées',
        noFlaggedExpensesInRange: 'Aucune dépense signalée dans cet intervalle',
    },
    allSettingsScreen: {
        subscription: 'Abonnement',
        domains: 'Domaines',
    },
    tabSelector: {
        chat: 'Discussion',
        room: 'Salle',
        distance: 'Distance',
        manual: 'Manuel',
        scan: 'Scanner',
        map: 'Carte',
        gps: 'GPS',
        odometer: 'Compteur kilométrique',
    },
    spreadsheet: {
        upload: 'Téléverser une feuille de calcul',
        import: 'Importer un tableau',
        dragAndDrop:
            '<muted-link>Faites glisser et déposez votre feuille de calcul ici, ou choisissez un fichier ci-dessous. Formats pris en charge : .csv, .txt, .xls et .xlsx.</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>Glissez-déposez votre feuille de calcul ici ou choisissez un fichier ci-dessous. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">En savoir plus</a> sur les formats de fichier pris en charge.</muted-link>`,
        chooseSpreadsheet: '<muted-link>Sélectionnez un fichier de feuille de calcul à importer. Formats pris en charge : .csv, .txt, .xls et .xlsx.</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>Sélectionnez un fichier de feuille de calcul à importer. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">En savoir plus</a> sur les formats de fichiers pris en charge.</muted-link>`,
        dragAndDropTransactions:
            '<muted-link>Faites glisser et déposez votre feuille de calcul ou votre relevé bancaire ici, ou choisissez un fichier ci-dessous. Formats pris en charge : .csv, .txt, .xls, .xlsx, .ofx et .qfx.</muted-link>',
        chooseSpreadsheetTransactions:
            '<muted-link>Sélectionnez un fichier de feuille de calcul ou de relevé bancaire à importer. Formats pris en charge : .csv, .txt, .xls, .xlsx, .ofx et .qfx.</muted-link>',
        fileContainsHeader: 'Le fichier contient des en-têtes de colonnes',
        column: (name: string) => `Colonne ${name}`,
        fieldNotMapped: (fieldName: string) => `Oups ! Un champ obligatoire (« ${fieldName} ») n’a pas été associé. Veuillez examiner et réessayer.`,
        singleFieldMultipleColumns: (fieldName: string) => `Oups ! Vous avez associé un seul champ (« ${fieldName} ») à plusieurs colonnes. Veuillez vérifier et réessayer.`,
        emptyMappedField: (fieldName: string) => `Oups ! Le champ (« ${fieldName} ») contient une ou plusieurs valeurs vides. Veuillez vérifier et réessayer.`,
        invalidApprovalLimit: 'Les limites d’approbation doivent être des montants valides dans la devise de l’espace de travail.',
        invalidOverAmount: 'Les montants dépassant la limite doivent être des montants valides dans la devise de l’espace de travail.',
        approverColumn: (position: number) => `Approbateur ${position}`,
        approverApprovalTypeColumn: (position: number) => `Type d’approbation de l’approbateur ${position}`,
        approverLimitColumn: (position: number) => `Approbateur ${position} au-dessus du montant`,
        approversOutOfOrder: (rowNumber: number) =>
            `Oups ! Il manque un approbateur à la ligne ${rowNumber}. Veuillez lister les approbateurs dans l’ordre, en commençant par l’Approbateur 1, puis réessayez.`,
        approverRepeated: (rowNumber: number) => `Oups ! La ligne ${rowNumber} indique le même approbateur plus d’une fois. Veuillez examiner et réessayer.`,
        invalidApprovalType: (rowNumber: number) => `Oups ! La ligne ${rowNumber} a un type d’approbation qui n’est ni « Always » ni « Over limit ». Veuillez examiner et réessayer.`,
        firstApproverOverLimit: (rowNumber: number) =>
            `Oups ! La ligne ${rowNumber} définit l’Approbateur 1 sur « Over limit », mais toutes les notes de frais vont à l’Approbateur 1. Veuillez examiner et réessayer.`,
        approvalLimitMismatch: `Il existe une incompatibilité entre le type d’approbation et le montant de dépassement pour ces approbateurs. Les approbateurs « Over limit » doivent avoir un montant de dépassement, et les approbateurs « Always » ne peuvent pas en avoir. Veuillez corriger cela et réessayer. <a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">En savoir plus</a>.`,
        decreasingApprovalLimits: (rowNumber: number) =>
            `Oups ! La ligne ${rowNumber} contient un approbateur « Over limit » avec un montant limite inférieur à celui de l’approbateur « Over limit » juste avant lui. Veuillez examiner et réessayer.`,
        fieldValueTooLong: (fieldName: string, limit: number) =>
            `Oups ! Le champ (« ${fieldName} ») contient une ou plusieurs valeurs de plus de ${limit} caractères. Veuillez vérifier et réessayer.`,
        importSuccessfulTitle: 'Importation réussie',
        importCategoriesNoneAddedOrUpdated: 'Aucune catégorie n’a été ajoutée ou mise à jour.',
        importCategoriesAdded: ({count}: {count: number}) => ({
            one: `${count} catégorie a été ajoutée.`,
            other: `${count} catégories ont été ajoutées.`,
        }),
        importCategoriesUpdated: ({count}: {count: number}) => ({
            one: `${count} catégorie a été mise à jour.`,
            other: `${count} catégories ont été mises à jour.`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} ${added === 1 ? 'catégorie' : 'catégories'} ajouté(s), ${updated} ${updated === 1 ? 'catégorie' : 'catégories'} mis(es) à jour.`,
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `${count} transaction a été ajoutée.`,
            other: `${count} transactions ont été ajoutées.`,
        }),
        importMembersNoneAddedOrUpdated: 'Aucun membre n’a été ajouté ni mis à jour.',
        importMembersAdded: ({count}: {count: number}) => ({
            one: `${count} membre a été ajouté.`,
            other: `${count} membres ont été ajoutés.`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: `${count} membre a été mis à jour.`,
            other: `${count} membres ont été mis à jour.`,
        }),
        importMembersAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} membre${added > 1 ? 's' : ''} ajouté, ${updated} membre${updated > 1 ? 's' : ''} mis à jour.`,
        importTagsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `${count} tag a été ajouté.`,
            other: `${count} tags ont été ajoutés.`,
        }),
        importMultiLevelTagsSuccessfulDescription: 'Des tags à plusieurs niveaux ont été ajoutés.',
        importPerDiemRatesSuccessfulDescription: ({count}: {count: number}) => ({
            one: `${count} taux de per diem a été ajouté.`,
            other: `${count} taux de per diem ont été ajoutés.`,
        }),
        importMerchantRulesSuccessfulDescription: ({count}: {count: number}) => {
            if (count === 0) {
                return "Aucune règle de marchand n'a été ajoutée, car elles existent toutes déjà.";
            }
            return {
                one: '1 règle de marchand a été ajoutée.',
                other: `${count} règles de marchand ont été ajoutées.`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: `${count} catégorie a été ignorée car elle n'existe pas dans cet espace de travail.`,
            other: `${count} catégories ont été ignorées car elles n'existent pas dans cet espace de travail.`,
        }),
        importMerchantRulesRequiredColumns:
            'Oups ! Vous devez associer au moins une colonne « Le marchand est » ou « Le marchand contient », ainsi qu’au moins un champ à mettre à jour. Veuillez examiner et réessayer.',
        importTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `${count} transaction a été importée.`,
            other: `${count} transactions ont été importées.`,
        }),
        importStatementSuccessfulDescription: 'Votre relevé bancaire a été téléchargé.',
        importFailedTitle: 'Échec de l’importation',
        importFailedDescription: 'Veuillez vous assurer que tous les champs sont correctement remplis, puis réessayez. Si le problème persiste, veuillez contacter Concierge.',
        importDescription: 'Choisissez les champs à faire correspondre à partir de votre feuille de calcul en cliquant sur le menu déroulant à côté de chaque colonne importée ci‑dessous.',
        sizeNotMet: 'La taille du fichier doit être supérieure à 0 octet',
        invalidFileMessage:
            'Le fichier que vous avez téléchargé est soit vide, soit contient des données non valides. Veuillez vous assurer que le fichier est correctement formaté et contient les informations nécessaires avant de le télécharger à nouveau.',
        importSpreadsheetLibraryError: 'Échec du chargement du module de feuille de calcul. Veuillez vérifier votre connexion Internet et réessayer.',
        importSpreadsheet: 'Importer un tableau',
        importWorkflows: 'Importer les workflows',
        downloadWorkflows: 'Télécharger les workflows',
        downloadCSV: 'Télécharger le CSV',
        importMemberConfirmation: () => ({
            one: `Veuillez confirmer les détails ci-dessous pour un nouveau membre de l’espace de travail qui sera ajouté dans le cadre de ce téléversement. Les membres existants ne recevront aucune mise à jour de rôle ni message d’invitation.`,
            other: (count: number) =>
                `Veuillez confirmer les détails ci-dessous pour les ${count} nouveaux membres de l’espace de travail qui seront ajoutés dans le cadre de ce téléversement. Les membres existants ne recevront aucune mise à jour de rôle ni message d’invitation.`,
        }),
        importCompanyCardTransactionsPendingMessage: 'L’apparition de nouvelles cartes et transactions peut prendre un certain temps, veuillez patienter.',
        importMembersRolePermissionWarning: 'Vous n’avez pas l’autorisation d’assigner certains rôles de membre. Tous les nouveaux membres concernés ont été invités en tant que membres.',
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: '1 fournisseur a été ignoré car il n’existe pas dans cet espace de travail.',
            other: `${count} fournisseurs ont été ignorés car ils n’existent pas dans cet espace de travail.`,
        }),
    },
    receipt: {
        upload: 'Télécharger le reçu',
        uploadMultiple: 'Téléverser des reçus',
        desktopSubtitleSingle: `ou faites-la glisser ici`,
        desktopSubtitleMultiple: `ou faites-les glisser et déposez-les ici`,
        alternativeMethodsTitle: 'Autres façons d’ajouter des reçus :',
        alternativeMethodsDownloadApp: ({downloadUrl}: {downloadUrl: string}) =>
            `<label-text><a href="${downloadUrl}">Téléchargez l'application</a> pour scanner depuis votre téléphone</label-text>`,
        alternativeMethodsForwardReceipts: ({email}: {email: string}) => `<label-text>Transférer les reçus à <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}: {phoneNumber: string; contactMethodsUrl: string}) =>
            `<label-text><a href="${contactMethodsUrl}">Ajoutez votre numéro</a> pour envoyer des reçus par SMS au ${phoneNumber}</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}: {phoneNumber: string}) => `<label-text>Envoyez des reçus par SMS au ${phoneNumber} (numéros américains uniquement)</label-text>`,
        takePhoto: 'Prendre une photo',
        cameraAccess: 'L’accès à la caméra est requis pour prendre des photos de reçus.',
        deniedCameraAccess: `L’accès à la caméra n’a toujours pas été accordé, veuillez suivre <a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">ces instructions</a>.`,
        cameraErrorTitle: 'Erreur de caméra',
        cameraErrorMessage: 'Une erreur s’est produite lors de la prise de la photo. Veuillez réessayer.',
        locationAccessTitle: 'Autoriser l’accès à la position',
        locationAccessMessage: 'L’accès à la localisation nous aide à garder votre fuseau horaire et votre devise exacts où que vous alliez.',
        locationErrorTitle: 'Autoriser l’accès à la position',
        locationErrorMessage: 'L’accès à la localisation nous aide à garder votre fuseau horaire et votre devise exacts où que vous alliez.',
        allowLocationFromSetting: `L’accès à la localisation nous aide à maintenir votre fuseau horaire et votre devise précis où que vous alliez. Veuillez autoriser l’accès à la localisation dans les paramètres d’autorisation de votre appareil.`,
        dropTitle: 'Laisse tomber',
        dropMessage: 'Déposez votre fichier ici',
        flash: 'flash',
        flipCamera: 'inverser la caméra',
        multiScan: 'numérisation multiple',
        receiptEnhancements: 'Améliorations des reçus',
        receiptEnhancementsEnabled: 'Améliorations des reçus activées',
        processingReceipt: 'Traitement du reçu...',
        receiptCaptured: 'Reçu capturé',
        shutter: 'obturateur',
        gallery: 'galerie',
        deleteReceipt: 'Supprimer le reçu',
        deleteConfirmation: 'Voulez-vous vraiment supprimer ce reçu ?',
        addReceipt: 'Ajouter un reçu',
        addAdditionalReceipt: 'Ajouter un reçu supplémentaire',
        scanFailed: 'Le reçu n’a pas pu être scanné, car il lui manque un commerçant, une date ou un montant.',
        crop: 'Recadrer',
        addAReceipt: {
            phrase1: 'Ajouter un reçu',
            phrase2: 'ou faites-en glisser un ici',
        },
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `Page ${page} sur ${pageCount}`,
        translate: 'Traduire',
        viewOriginal: 'Afficher l’original',
        translationDisclaimer: 'L’IA peut faire des erreurs. Veuillez vérifier l’original.',
        translationError: {
            unreadable: 'Nous n’avons pas pu lire ce reçu avec suffisamment de clarté pour le traduire.',
            alreadyInLanguage: 'Ce reçu est déjà dans votre langue.',
            generic: "Nous n'avons pas pu traduire ce reçu. Veuillez réessayer.",
        },
    },
    quickAction: {
        scanReceipt: 'Scanner le reçu',
        recordDistance: 'Suivre la distance',
        requestMoney: 'Créer une dépense',
        perDiem: 'Créer un per diem',
        splitBill: 'Fractionner la dépense',
        splitScan: 'Diviser le reçu',
        splitDistance: 'Diviser la distance',
        paySomeone: (name?: string) => `Payer ${name ?? 'quelqu’un'}`,
        assignTask: 'Assigner la tâche',
        header: 'Action rapide',
        noLongerHaveReportAccess: 'Vous n’avez plus accès à votre précédente destination d’action rapide. Choisissez-en une nouvelle ci-dessous.',
        updateDestination: 'Mettre à jour la destination',
        createReport: 'Créer une note de frais',
        createTimeExpense: 'Créer une dépense de temps',
    },
    iou: {
        homeAddressRequired: {
            title: 'L’adresse du domicile est obligatoire',
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `Avant de suivre une distance, vous devez ajouter votre adresse personnelle à votre profil privé. ${workspaceName} utilise cette adresse pour les déductions de navette.`
                    : 'Avant de suivre une distance, vous devez ajouter votre adresse personnelle à votre profil privé. Cet espace de travail utilise cette adresse pour les déductions liées aux trajets domicile-travail.',
            cta: 'Ajouter une adresse domicile',
        },
        expenseAdded: 'Dépense ajoutée',
        invoiceSent: 'Facture envoyée',
        amount: 'Montant',
        percent: 'Pourcentage',
        date: 'Date',
        taxAmount: 'Montant de la taxe',
        taxRate: "Taux d'imposition",
        approve: ({
            formattedAmount,
        }: {
            formattedAmount?: string;
        } = {}) => (formattedAmount ? `Approuver ${formattedAmount}` : 'Approuver'),
        approved: 'Approuvé',
        cash: 'Espèces',
        card: 'Carte',
        purchase: 'Achat',
        split: 'Diviser',
        splitExpense: 'Fractionner la dépense',
        splitDates: 'Diviser les dates',
        splitDateRange: (startDate: string, endDate: string, count: number) => `Du ${startDate} au ${endDate} (${count} jours)`,
        splitExpenseSubtitle: (amount: string, merchant: string) => `${amount} de ${merchant}`,
        splitByPercentage: 'Diviser par pourcentage',
        splitByDate: 'Diviser par date',
        addSplit: 'Ajouter une répartition',
        makeSplitsEven: 'Rendre les répartitions égales',
        editSplits: 'Modifier les répartitions',
        totalAmountGreaterThanOriginal: (amount: string) => `Le montant total est supérieur de ${amount} à la dépense initiale.`,
        totalAmountLessThanOriginal: (amount: string) => `Le montant total est inférieur de ${amount} à la dépense initiale.`,
        splitExpenseZeroAmount: 'Veuillez saisir un montant valide avant de continuer.',
        splitExpenseOneMoreSplit: 'Aucune répartition ajoutée. Ajoutez-en au moins une pour enregistrer.',
        splitExpenseEditTitle: (amount: string, merchant: string) => `Modifier ${amount} pour ${merchant}`,
        removeSplit: 'Supprimer la répartition',
        splitExpenseCannotBeEditedModalTitle: 'Cette dépense ne peut pas être modifiée',
        splitExpenseCannotBeEditedModalDescription: 'Les dépenses approuvées ou payées ne peuvent pas être modifiées',
        splitExpenseDistanceErrorModalDescription: 'Veuillez corriger l’erreur de taux de distance, puis réessayer.',
        splitExpensePerDiemRateErrorModalDescription: 'Veuillez corriger l’erreur de taux de per diem et réessayer.',
        paySomeone: (name?: string) => `Payer ${name ?? 'quelqu’un'}`,
        expense: 'Dépense',
        categorize: 'Catégoriser',
        share: 'Partager',
        participants: 'Participants',
        createExpense: 'Créer une dépense',
        trackDistance: 'Suivre la distance',
        createExpenses: (expensesNumber: number) => `Créer ${expensesNumber} dépenses`,
        removeExpense: 'Supprimer la dépense',
        removeThisExpense: 'Supprimer cette dépense',
        removeExpenseConfirmation: 'Voulez-vous vraiment supprimer ce reçu ? Cette action est irréversible.',
        addExpense: 'Ajouter une dépense',
        createAnExpense: 'Créer une dépense',
        chooseRecipient: 'Choisir le destinataire',
        createExpenseWithAmount: ({amount}: {amount: string}) => `Créer une dépense de ${amount}`,
        confirmDetails: 'Confirmer les détails',
        pay: 'Payer',
        cancelPayment: 'Annuler le paiement',
        cancelPaymentConfirmation: 'Voulez-vous vraiment annuler ce paiement ?',
        viewDetails: 'Afficher les détails',
        pending: 'En attente',
        canceled: 'Annulé',
        posted: 'Publié',
        deleteReceipt: 'Supprimer le reçu',
        findExpense: 'Trouver une dépense',
        deletedTransaction: (amount: string, merchant: string) => `a supprimé une dépense (${amount} pour ${merchant})`,
        movedFromReport: (reportName: string) => `a déplacé une dépense depuis ${reportName}`,
        movedFromReportNoName: 'a déplacé une dépense',
        movedTransactionTo: (reportUrl: string, reportName: string) => `a déplacé cette dépense vers <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionToAnotherReport: 'a déplacé cette dépense vers un autre rapport',
        movedTransactionFrom: (reportUrl: string, reportName: string) => `a déplacé cette dépense depuis <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionFromAnotherReport: 'a déplacé cette dépense depuis un autre rapport',
        unreportedTransaction: (reportUrl: string) => `a déplacé cette dépense vers votre <a href="${reportUrl}">espace personnel</a>`,
        movedAction: (shouldHideMovedReportUrl: boolean, movedReportUrl: string, newParentReportUrl: string, toPolicyName: string) => {
            if (shouldHideMovedReportUrl) {
                return `a déplacé cette note de frais vers l’espace de travail <a href="${newParentReportUrl}">${toPolicyName}</a>`;
            }
            return `a déplacé cette <a href="${movedReportUrl}">note de frais</a> vers l’espace de travail <a href="${newParentReportUrl}">${toPolicyName}</a>`;
        },
        pendingMatchWithCreditCard: 'Reçu en attente de rapprochement avec la transaction par carte',
        pendingMatch: 'Correspondance en attente',
        pendingMatchWithCreditCardDescription: 'Reçu en attente de rapprochement avec une transaction par carte. Marquez comme paiement en espèces pour annuler.',
        markAsCash: 'Marquer comme espèces',
        confirmApproveReportViolations: {
            title: 'Approuver quand même ?',
            description: 'Cette note de frais comporte des violations de politique. Voulez-vous vraiment l’approuver sans y apporter de modifications ?',
        },
        confirmSubmitReportViolations: {
            title: 'Soumettre le rapport ?',
            description: 'Ce rapport contient des violations de politique. Voulez-vous vraiment le soumettre sans apporter de modifications ?',
            titleMarkAsDone: 'Marquer comme terminé ?',
            descriptionMarkAsDone: 'Ce rapport contient des violations de politique. Voulez-vous vraiment le marquer comme terminé sans apporter de modifications ?',
            rejectedExpense: 'Dépense rejetée non marquée comme résolue',
            reportRejected: 'Rapport précédemment rejeté',
            pendingCardMatch: 'Dépense en attente d’une correspondance potentielle avec une transaction par carte',
        },
        routePending: 'Acheminement en attente...',
        automaticallyEnterExpenseDetails: 'Concierge remplira les détails pour vous.',
        receiptScanning: () => ({
            one: 'Scan des reçus...',
            other: 'Scan des reçus...',
        }),
        scanMultipleReceipts: 'Scanner plusieurs reçus',
        scanMultipleReceiptsDescription: 'Prenez des photos de tous vos reçus en une seule fois, puis confirmez vous-même les détails ou nous le ferons pour vous.',
        receiptScanInProgress: 'Scan du reçu en cours',
        receiptScanInProgressDescription: 'Scan du reçu en cours. Revenez plus tard ou saisissez les détails maintenant.',
        removeFromReport: 'Retirer de la note de frais',
        moveToPersonalSpace: 'Déplacer les dépenses vers votre espace personnel',
        duplicateTransaction: (isSubmitted: boolean) =>
            !isSubmitted
                ? 'Des dépenses potentiellement en double ont été identifiées. Examinez les doublons pour permettre la soumission.'
                : "Des dépenses potentiellement en double ont été identifiées. Examinez les doublons pour permettre l'approbation.",
        receiptIssuesFound: () => ({
            one: 'Problème détecté',
            other: 'Problèmes détectés',
        }),
        fieldPending: 'En attente...',
        defaultRate: 'Taux par défaut',
        receiptMissingDetails: 'Reçu incomplet',
        missingAmount: 'Montant manquant',
        missingMerchant: 'Commerçant manquant',
        receiptStatusTitle: 'Analyse en cours…',
        receiptStatusText: 'Vous seul pouvez voir ce reçu pendant son analyse. Revenez plus tard ou saisissez les détails maintenant.',
        receiptScanningFailed: 'L’analyse du reçu a échoué. Veuillez saisir les détails manuellement.',
        allTransactionsPendingNextStep:
            "Toutes les transactions sont en attente. Vous ne pouvez pas soumettre cette note de frais avant qu'elles ne soient comptabilisées dans quelques jours.",
        companyInfo: 'Informations sur l’entreprise',
        companyInfoDescription: 'Nous avons besoin de quelques informations supplémentaires avant que vous puissiez envoyer votre première facture.',
        yourCompanyName: 'Nom de votre entreprise',
        yourCompanyWebsite: 'Site web de votre entreprise',
        yourCompanyWebsiteNote: 'Si vous n’avez pas de site web, vous pouvez indiquer à la place le profil LinkedIn ou le profil sur les réseaux sociaux de votre entreprise.',
        invalidDomainError: 'Vous avez saisi un domaine invalide. Pour continuer, veuillez saisir un domaine valide.',
        publicDomainError: 'Vous avez saisi un domaine public. Pour continuer, veuillez saisir un domaine privé.',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} dépense`,
                other: (count: number) => `${formattedCount ?? count} dépenses`,
            };
        },
        deleteExpense: () => ({
            one: 'Supprimer la dépense',
            other: 'Supprimer des dépenses',
        }),
        deleteConfirmation: () => ({
            one: 'Voulez-vous vraiment supprimer cette dépense ?',
            other: 'Voulez-vous vraiment supprimer ces dépenses ?',
        }),
        deleteReport: () => ({
            one: 'Supprimer le rapport',
            other: 'Supprimer les rapports',
        }),
        deleteReportConfirmation: () => ({
            one: 'Êtes-vous sûr de vouloir supprimer ce rapport ?',
            other: 'Êtes-vous sûr de vouloir supprimer ces rapports ?',
        }),
        deleteExpenseReportConfirmation: 'Êtes-vous sûr de vouloir supprimer ce rapport ? Toutes les dépenses de ce rapport seront considérées comme non déclarées.',
        deleteAllSelectedExpensesConfirmation: 'Voulez-vous vraiment supprimer toutes les dépenses sélectionnées, y compris celles qui ne sont pas encore chargées ?',
        deleteAllSelectedExpensesSomePendingConfirmation:
            'Voulez-vous vraiment supprimer toutes les dépenses sélectionnées, y compris celles qui ne sont pas encore chargées ? Certaines sont en attente et nous pourrions les importer à nouveau si elles sont comptabilisées.',
        deleteAllSelectedReportsConfirmation: 'Voulez-vous vraiment supprimer tous les rapports sélectionnés, y compris ceux qui ne sont pas encore chargés ?',
        settledExpensify: 'Payé',
        paidStatusMarkedAsPaid: 'Marqué comme payé',
        paidStatusWithdrawing: 'Retrait',
        paidStatusConfirmed: 'Confirmé',
        done: 'Terminé',
        settledElsewhere: 'Payé ailleurs',
        individual: 'Individuel',
        business: 'Professionnel',
        settlePersonal: (formattedAmount?: string) => (formattedAmount ? `Payer ${formattedAmount} en tant que particulier` : `Payer avec un compte personnel`),
        settleWallet: (formattedAmount?: string) => (formattedAmount ? `Payer ${formattedAmount} avec le portefeuille` : `Payer avec le portefeuille`),
        settlePayment: (formattedAmount: string) => `Payer ${formattedAmount}`,
        settleBusiness: (formattedAmount?: string) => (formattedAmount ? `Payer ${formattedAmount} en tant qu’entreprise` : `Payer avec le compte professionnel`),
        payElsewhere: (formattedAmount?: string) => (formattedAmount ? `Marquer ${formattedAmount} comme payé` : `Marquer comme payé`),
        confirmPaymentReceivedModalTitle: 'Confirmer la réception du paiement',
        receivedPayment: 'Paiement reçu',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}paiement reçu`,
        receivedPaymentConfirmation: 'Veuillez continuer uniquement si vous avez déjà reçu le paiement en dehors d’Expensify.',
        confirmReceivedPayment: 'Oui, j’ai reçu le paiement.',
        settleInvoicePersonal: (amount?: string, last4Digits?: string) => (amount ? `a payé ${amount} avec le compte personnel ${last4Digits}` : `Payé avec un compte personnel`),
        settleInvoiceBusiness: (amount?: string, last4Digits?: string) => (amount ? `a payé ${amount} avec le compte professionnel ${last4Digits}` : `Payé avec le compte professionnel`),
        payWithPolicy: (policyName: string, formattedAmount?: string) => (formattedAmount ? `Payer ${formattedAmount} via ${policyName}` : `Payer via ${policyName}`),
        bankPaySkippedReportsDescription:
            "Ces notes de frais n'ont pas été payées via le compte bancaire car elles sont soit non remboursables, soit ont un montant total égal ou inférieur à zéro. Vous pouvez les marquer manuellement comme payées si vous préférez.",
        bankPayAllReportsSkippedDescription:
            'Les notes de frais sélectionnées ne sont pas remboursables ou ont un montant total égal ou inférieur à zéro. Vous pouvez marquer manuellement ces notes de frais comme payées si vous le préférez.',
        bankPayReportSkippedDescription:
            'Cette note de frais n’est pas remboursable ou a un montant total égal ou inférieur à zéro. Vous pouvez la marquer comme payée manuellement si vous le préférez.',
        businessBankAccount: (amount?: string, last4Digits?: string) => (amount ? `a payé ${amount} avec le compte bancaire ${last4Digits}` : `payé avec le compte bancaire ${last4Digits}`),
        automaticallyPaidWithBusinessBankAccount: (amount?: string, last4Digits?: string) =>
            `payé ${amount ? `${amount} ` : ''} avec le compte bancaire ${last4Digits} via les <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">règles d’espace de travail</a>`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}: {paymentMessage: string; expectedDateMessage: string}) => `${paymentMessage}. ${expectedDateMessage}`,
        invoicePersonalBank: (lastFour: string) => `Compte personnel • ${lastFour}`,
        invoiceBusinessBank: (lastFour: string) => `Compte professionnel • ${lastFour}`,
        nextStep: 'Étapes suivantes',
        finished: 'Terminé',
        flip: 'Retourner',
        sendInvoice: (amount: string) => `Envoyer la facture de ${amount}`,
        expenseAmount: (formattedAmount: string, comment?: string) => `${formattedAmount}${comment ? `pour ${comment}` : ''}`,
        submitted: (memo?: string) => `soumis${memo ? `, indiquant « ${memo} »` : ''}`,
        markedAsDone: (memo?: string) => `marqué comme terminé${memo ? `, en indiquant « ${memo} »` : ''}`,
        automaticallySubmitted: `soumis via <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">soumissions différées</a>`,
        queuedToSubmitViaDEW: 'en file d’attente pour être soumis via le circuit d’approbation personnalisé',
        queuedToApproveViaDEW: 'mis en file d’attente pour approbation via un processus d’approbation personnalisé',
        trackedAmount: (formattedAmount: string, comment?: string) => `suivi de ${formattedAmount}${comment ? `pour ${comment}` : ''}`,
        splitAmount: (amount: string) => `diviser ${amount}`,
        didSplitAmount: (formattedAmount: string, comment?: string) => `diviser ${formattedAmount}${comment ? `pour ${comment}` : ''}`,
        yourSplit: (amount: string) => `Votre part ${amount}`,
        payerOwesAmount: (amount: number | string, payer: string, comment?: string) => `${payer} doit ${amount}${comment ? `pour ${comment}` : ''}`,
        payerOwes: (payer: string) => `${payer} doit :`,
        payerPaidAmount: (amount: number | string, payer?: string) => `${payer ? `${payer} ` : ''}a payé ${amount}`,
        payerPaid: (payer: string) => `${payer} a payé :`,
        payerSpentAmount: (amount: number | string, payer?: string) => `${payer} a dépensé ${amount}`,
        payerSpent: (payer: string) => `${payer} a dépensé :`,
        managerApproved: (manager: string) => `${manager} a approuvé :`,
        managerApprovedAmount: (manager: string, amount: number | string) => `${manager} a approuvé ${amount}`,
        payerSettled: (amount: number | string) => `payé ${amount}`,
        automaticallyApproved: `approuvé via les <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">règles de l'espace de travail</a>`,
        approvedAmount: (amount: number | string) => `${amount} approuvé`,
        approvedMessage: `approuvé`,
        unapproved: `Non approuvé`,
        automaticallyForwarded: `approuvé via les <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">règles de l'espace de travail</a>`,
        forwarded: (memo?: string) => `approuvé${memo ? `, indiquant « ${memo} »` : ''}`,
        rejectedThisReport: 'rejeté',
        waitingOnBankAccount: (submitterDisplayName: string) => `a commencé le paiement, mais attend que ${submitterDisplayName} ajoute un compte bancaire personnel.`,
        waitingOnVendorBankAccount: (vendorDisplayName: string) => `a commencé le paiement, mais attend que ${vendorDisplayName} ajoute un compte bancaire.`,
        adminCanceledRequest: 'a annulé le paiement',
        canceledRequest: (amount: string, submitterDisplayName: string) =>
            `a annulé le paiement de ${amount}, car ${submitterDisplayName} n’a pas activé son Portefeuille Expensify dans un délai de 30 jours`,
        settledAfterAddedBankAccount: (submitterDisplayName: string, amount: string) => `${submitterDisplayName} a ajouté un compte bancaire. Le paiement de ${amount} a été effectué.`,
        paidElsewhere: (payer?: string, comment?: string) => `${payer ? `${payer} ` : ''}marqué comme payé${comment ? `, en disant « ${comment} »` : ''}`,
        paidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}payé avec le portefeuille`,
        automaticallyPaidWithExpensify: (payer?: string) =>
            `${payer ? `${payer} ` : ''}payé avec Expensify via les <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">règles de l’espace de travail</a>`,
        reimbursedThisReport: 'a remboursé cette note de frais',
        paidThisBill: 'a payé cette facture',
        reimbursedOnBehalfOf: (actor: string) => `au nom de ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `à partir du compte bancaire se terminant par ${debitBankAccount}`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `a payé ${amount} du compte ${debitBankAccount} vers le compte ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) => `${submitter} a ajouté un compte bancaire, retirant la note de frais de la mise en attente. Le remboursement est lancé`,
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
                ? `. L’argent est en route vers votre ${creditBankAccount ? `compte bancaire se terminant par ${creditBankAccount}` : 'compte'}. Remboursement estimé pour être terminé le ${expectedDate}.`
                : `. L’argent est en route vers le compte bancaire de ${submitterLogin}${creditBankAccount ? ` se terminant par ${creditBankAccount}` : ''}. Remboursement estimé pour le ${expectedDate}.`,
        reimbursedWithCheck: ' par chèque.',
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
            const paymentMethod = isCard ? 'carte' : 'compte bancaire';
            return isCurrentUser
                ? `. L’argent est en route vers votre ${creditBankAccount ? `compte bancaire se terminant par ${creditBankAccount}` : 'compte'} (payé via ${paymentMethod}). Cela prend généralement 4 à 5 jours ouvrables.`
                : `. L’argent est en route vers le compte bancaire de ${submitterLogin}${creditBankAccount ? ` se terminant par ${creditBankAccount}` : ''} (payé via ${paymentMethod}). Cela prend généralement 4 à 5 jours ouvrables.`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            ` par dépôt direct (ACH)${creditBankAccount ? ` vers le compte bancaire se terminant par ${creditBankAccount}.` : '. '}${expectedDate ? `Le remboursement devrait être terminé d'ici le ${expectedDate}.` : 'Cela prend généralement 4 à 5 jours ouvrables.'}`,
        noReimbursableExpenses: 'Cette note de frais a un montant non valide',
        pendingConversionMessage: 'Le total sera mis à jour quand vous serez de nouveau en ligne',
        changedTheExpense: 'a modifié la dépense',
        addedReceipt: 'a ajouté un reçu',
        removedReceipt: 'a supprimé un reçu',
        setTheRequest: (valueName: string, newValueToDisplay: string) => `le ${valueName} sur ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, newAmountToDisplay: string) =>
            `défini le ${translatedChangedField} sur ${newMerchant}, ce qui a défini le montant sur ${newAmountToDisplay}`,
        removedTheRequest: (valueName: string, oldValueToDisplay: string) => `le ${valueName} (anciennement ${oldValueToDisplay})`,
        updatedTheRequest: (valueName: string, newValueToDisplay: string, oldValueToDisplay: string) => `le ${valueName} sur ${newValueToDisplay} (précédemment ${oldValueToDisplay})`,
        updatedTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, oldMerchant: string, newAmountToDisplay: string, oldAmountToDisplay: string) =>
            `a modifié ${translatedChangedField} en ${newMerchant} (auparavant ${oldMerchant}), ce qui a mis à jour le montant à ${newAmountToDisplay} (auparavant ${oldAmountToDisplay})`,
        basedOnAI: 'd’après l’activité précédente',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) =>
            rulesLink ? `en fonction des <a href="${rulesLink}">règles de l’espace de travail</a>` : 'en fonction de la règle de l’espace de travail',
        threadExpenseReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} ${comment ? `pour ${comment}` : 'dépense'}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `Note de frais de facture n° ${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} envoyé${comment ? `pour ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName?: string, workspaceName?: string) => `a déplacé la dépense de l’espace personnel vers ${workspaceName ?? `discuter avec ${reportName}`}`,
        movedToPersonalSpace: 'a déplacé la dépense vers l’espace personnel',
        error: {
            invalidCategoryLength: 'Le nom de la catégorie dépasse 255 caractères. Veuillez le raccourcir ou choisir une autre catégorie.',
            invalidTagLength: 'Le nom du tag dépasse 255 caractères. Veuillez le raccourcir ou choisir un autre tag.',
            invalidAmount: 'Veuillez saisir un montant valide avant de continuer',
            invalidDistance: 'Veuillez saisir une distance valide avant de continuer',
            invalidReadings: 'Veuillez saisir les relevés de début et de fin pour continuer',
            negativeDistanceNotAllowed: 'Le relevé de fin doit être supérieur au relevé de début',
            distanceAmountTooLarge: 'Le montant total est trop élevé. Réduisez la distance ou diminuez le taux.',
            distanceAmountTooLargeReduceDistance: 'Le montant total est trop élevé. Réduisez la distance.',
            distanceAmountTooLargeReduceRate: 'Le montant total est trop élevé. Diminuez le taux.',
            odometerReadingTooLarge: (formattedMax: string) => `Les lectures du compteur kilométrique ne peuvent pas dépasser ${formattedMax}.`,
            invalidIntegerAmount: 'Veuillez saisir un montant entier en dollars avant de continuer',
            invalidTaxAmount: (amount: string) => `Le montant maximal de taxe est de ${amount}`,
            invalidSplit: 'La somme des répartitions doit être égale au montant total',
            invalidSplitParticipants: 'Veuillez saisir un montant supérieur à zéro pour au moins deux participants',
            invalidSplitYourself: 'Veuillez saisir un montant non nul pour votre répartition',
            noParticipantSelected: 'Veuillez sélectionner un participant',
            other: 'Erreur inattendue. Veuillez réessayer plus tard.',
            payFailedExpenseDeleted: 'Le paiement a échoué car la note de frais a été supprimée.',
            genericCreateFailureMessage: 'Erreur inattendue lors de la soumission de cette dépense. Veuillez réessayer plus tard.',
            genericCreateInvoiceFailureMessage: 'Erreur inattendue lors de l’envoi de cette facture. Veuillez réessayer plus tard.',
            genericHoldExpenseFailureMessage: 'Erreur inattendue lors de la mise en attente de cette dépense. Veuillez réessayer ultérieurement.',
            genericUnholdExpenseFailureMessage: 'Erreur inattendue lors de la levée de la mise en attente de cette dépense. Veuillez réessayer plus tard.',
            receiptDeleteFailureError: 'Erreur inattendue lors de la suppression de ce reçu. Veuillez réessayer plus tard.',
            receiptFailureMessage:
                '<rbr>Une erreur s’est produite lors du téléchargement de votre reçu. Veuillez <a href="download">enregistrer le reçu</a> et <a href="retry">réessayer</a> plus tard.</rbr>',
            receiptFailureMessageShort: 'Une erreur s’est produite lors du téléchargement de votre reçu.',
            receiptUploadFailedMessage: 'Le téléversement a échoué. Réessayez ou enregistrez pour plus tard.',
            saveReceipt: 'Enregistrer le reçu',
            genericDeleteFailureMessage: 'Erreur inattendue lors de la suppression de cette dépense. Veuillez réessayer plus tard.',
            genericEditFailureMessage: 'Erreur inattendue lors de la modification de cette dépense. Veuillez réessayer plus tard.',
            descriptionTooLong: 'Cette description est trop longue. Raccourcissez-la ou supprimez une partie de la mise en forme.',
            genericSplitFailureMessage: 'Erreur inattendue lors du fractionnement de cette dépense. Veuillez réessayer plus tard.',
            genericSmartscanFailureMessage: 'Des champs manquent à la transaction',
            duplicateWaypointsErrorMessage: 'Veuillez supprimer les points de passage en double',
            atLeastTwoDifferentWaypoints: 'Veuillez saisir au moins deux adresses différentes',
            splitExpenseMultipleParticipantsErrorMessage: "Une dépense ne peut pas être répartie entre un espace de travail et d'autres membres. Veuillez modifier votre sélection.",
            invalidMerchant: 'Veuillez saisir un commerçant valide',
            atLeastOneAttendee: 'Au moins un participant doit être sélectionné',
            invalidQuantity: 'Veuillez saisir une quantité valide',
            quantityGreaterThanZero: 'La quantité doit être supérieure à zéro',
            invalidSubrateLength: 'Il doit y avoir au moins un sous-taux',
            invalidRate: 'Taux non valide pour cet espace de travail. Veuillez sélectionner un taux disponible dans l’espace de travail.',
            endDateBeforeStartDate: 'La date de fin ne peut pas être antérieure à la date de début',
            endDateSameAsStartDate: 'La date de fin ne peut pas être identique à la date de début',
            manySplitsProvided: `Le nombre maximal de répartitions autorisées est de ${CONST.IOU.SPLITS_LIMIT}.`,
            dateRangeExceedsMaxDays: `La plage de dates ne peut pas dépasser ${CONST.IOU.SPLITS_LIMIT} jours.`,
            unableToSubmitReport: 'Impossible de soumettre la note de frais',
            unableToMarkAsDone: 'Impossible de marquer comme terminé',
            allTransactionsPendingDescription:
                'Vous ne pouvez pas soumettre cette note de frais, car toutes les transactions sont en attente. Leur comptabilisation peut prendre quelques jours.',
            allTransactionsPendingMarkAsDoneDescription:
                'Vous ne pouvez pas marquer cette note de frais comme terminée, car toutes les transactions sont en attente. Leur comptabilisation peut prendre quelques jours.',
            allExpensesOnHoldDescription: 'Vous ne pouvez pas soumettre cette note de frais, car toutes les dépenses sont en attente. Supprimez le blocage pour soumettre.',
            allExpensesOnHoldMarkAsDoneDescription:
                'Vous ne pouvez pas marquer cette note de frais comme terminée, car toutes les dépenses sont en attente. Supprimez le blocage pour continuer.',
            reportsNotSubmittedTitle: 'Soumettre des notes de frais',
            reportsNotMarkedAsDoneTitle: 'Marquer les notes de frais comme terminées',
            reportsNotSubmittedDescription: "Ces notes de frais n'ont pas pu être soumises. Vérifiez qu'aucune dépense n'est en attente ou en suspens, puis réessayez.",
            reportsNotMarkedAsDoneDescription: "Ces notes de frais n'ont pas pu être marquées comme terminées. Vérifiez qu'aucune dépense n'est en attente ou en suspens, puis réessayez.",
            stitchOdometerImagesFailed: 'Échec de la combinaison des images de l’odomètre. Veuillez réessayer plus tard.',
            failedToSaveOdometerDraft: 'Impossible d’enregistrer votre brouillon de compteur kilométrique. Veuillez réessayer.',
            receiptUploadFailedSaveOnlyMessage: 'Téléversement échoué. Enregistrez votre reçu pour le conserver.',
        },
        dismissReceiptError: 'Ignorer l’erreur',
        dismissReceiptErrorConfirmation: 'Attention ! Ignorer cette erreur supprimera complètement votre reçu téléversé. Êtes-vous sûr ?',
        waitingOnEnabledWallet: (submitterDisplayName: string) => `a commencé à régler. Le paiement est en attente jusqu’à ce que ${submitterDisplayName} active son portefeuille.`,
        enableWallet: 'Activer le portefeuille',
        hold: 'En attente',
        sendToSomeone: 'Envoyer à quelqu’un',
        submitToEmployer: 'Soumettre à mon employeur',
        unhold: 'Supprimer la mise en attente',
        holdExpense: () => ({
            one: 'Mettre la dépense en attente',
            other: 'Mettre les dépenses en attente',
        }),
        unholdExpense: 'Annuler la mise en attente de la dépense',
        heldExpense: 'a mis cette dépense en attente',
        unheldExpense: 'blocage levé pour cette dépense',
        moveUnreportedExpense: 'Déplacer la dépense non déclarée',
        addExistingExpense: 'Ajouter une dépense existante',
        selectExistingExpense: 'Sélectionnez au moins une dépense à ajouter à la note de frais.',
        emptyStateExistingExpenseTitle: 'Aucune dépense existante',
        emptyStateExistingExpenseSubtitle: 'Il semble que vous n’ayez aucune dépense existante. Essayez d’en créer une ci-dessous.',
        addExistingExpenseConfirm: 'Ajouter à la note de frais',
        newReport: 'Nouvelle note de frais',
        explainHold: () => ({
            one: 'Expliquez pourquoi vous retenez cette dépense.',
            other: 'Expliquez pourquoi vous retenez ces dépenses.',
        }),
        explainHoldApprover: () => ({
            one: "Expliquez ce dont vous avez besoin avant d'approuver cette dépense.",
            other: "Expliquez ce dont vous avez besoin avant d'approuver ces dépenses.",
        }),
        retracted: 'Retiré',
        retract: 'Retirer',
        reopened: 'rouvert',
        reopenReport: 'Rouvrir la note de frais',
        reopenExportedReportConfirmation: ({connectionName}: {connectionName: string}) =>
            `Cette note de frais a déjà été exportée vers ${connectionName}. La modifier peut entraîner des incohérences de données. Voulez-vous vraiment rouvrir cette note de frais ?`,
        reason: 'Raison',
        holdReasonRequired: 'Un motif est obligatoire lors de la mise en attente.',
        expenseWasPutOnHold: 'La dépense a été mise en attente',
        expenseOnHold: 'Cette dépense a été mise en attente. Veuillez examiner les commentaires pour connaître les prochaines étapes.',
        expensesOnHold: 'Toutes les dépenses ont été mises en attente. Veuillez examiner les commentaires pour connaître les prochaines étapes.',
        expenseDuplicate: 'Cette dépense présente des détails similaires à une autre. Veuillez examiner les doublons pour continuer.',
        someDuplicatesArePaid: 'Certains de ces doublons ont déjà été approuvés ou payés.',
        someDuplicatesAreUnavailable: "Certains de ces doublons n'ont pas pu être chargés, vous pouvez donc uniquement tous les conserver.",
        reviewDuplicates: 'Examiner les doublons',
        keepAll: 'Tout garder',
        keepSelected: 'Garder la sélection',
        noDuplicatesTitle: 'Tout est en ordre !',
        noDuplicatesDescription: "Il n'y a aucune transaction en double à vérifier ici.",
        confirmApprove: 'Confirmer le montant approuvé',
        confirmApprovalWithHeldAmount: "Le rapport contient des dépenses en attente. Approuver uniquement les dépenses conformes, ou approuver l'ensemble du rapport ?",
        confirmApprovalAllHoldAmount: 'Toutes les dépenses sont en attente. Approuver quand même ?',
        confirmPay: 'Confirmer le montant du paiement',
        wisePaymentSummary: {
            confirmPayment: 'Confirmer le paiement',
            employeeWillReceive: 'L’employé recevra',
            companyWillPay: 'L’entreprise paiera',
            totalFees: 'Frais totaux',
            fxRate: 'Taux de change',
            paymentDetails: 'Détails du paiement',
            employeeReceived: "L'employé a reçu",
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>Le destinataire peut recevoir moins en raison des frais facturés par sa banque et des taxes étrangères. En cliquant sur ${buttonText}, j’accepte les <a href="${CONST.WISE.TERMS_URL}">Conditions d’utilisation</a> et la <a href="${CONST.WISE.PRIVACY_URL}">Politique de confidentialité</a> de Wise.</muted-text-micro>`,
            payAll: 'Tout payer',
            fxRateExpiredTitle: 'Taux de change expiré',
            fxRatesExpiredTitle: 'Taux de change expirés',
            fxRateExpiredPrompt: 'Vérifiez le taux le plus récent avant de payer.',
            fxRatesExpiredPrompt: 'Vérifiez les taux les plus récents avant de payer.',
            getLatestRate: 'Obtenir le dernier taux',
            getLatestRates: 'Obtenir les derniers taux',
            reportCount: ({count}: {count: number}) => ({
                one: '1 note de frais',
                other: `${count} notes de frais`,
            }),
            downloadReceipt: 'Télécharger le reçu',
            paymentServicesProvidedByWise: 'Services de paiement fournis par Wise',
            companyPaid: 'Payé par l’entreprise',
        },
        confirmPayAmount: 'Payez ce qui n’est pas en attente, ou payez l’intégralité de la note de frais.',
        confirmPayAllHoldAmount: () => ({
            one: 'Cette dépense est en attente. Voulez-vous tout de même la payer ?',
            other: 'Ces dépenses sont en attente. Voulez-vous payer quand même ?',
        }),
        payOnly: 'Payer uniquement',
        approveOnly: 'Approuver uniquement',
        holdEducationalTitle: 'Devriez-vous conserver cette dépense ?',
        whatIsHoldExplain: "La mise en attente revient à mettre une « pause » sur une dépense jusqu'à ce que vous soyez prêt à la soumettre.",
        whatIsHoldExplainDM: "La mise en attente revient a mettre une depense en 'pause' jusqu'a ce que vous soyez pret a l'envoyer.",
        holdIsLeftBehind: 'Les dépenses retenues sont laissées de côté même si vous soumettez une note de frais entière.',
        holdIsLeftBehindDM: 'Les depenses retenues ne seront pas envoyees tant que vous ne retirerez pas la mise en attente.',
        unholdWhenReady: 'Retirez les dépenses de la mise en attente lorsque vous êtes prêt à les soumettre.',
        unholdWhenReadyDM: 'Retirez la mise en attente des depenses lorsque vous etes pret a les envoyer.',
        changePolicyEducational: {
            title: 'Vous avez déplacé cette note de frais !',
            description: 'Vérifiez attentivement ces éléments, qui ont tendance à changer lorsque vous déplacez des notes de frais vers un nouvel espace de travail.',
            reCategorize: '<strong>Recatégorisez toutes les dépenses</strong> pour respecter les règles de l’espace de travail.',
            workflows: 'Cette note de frais peut désormais être soumise à un <strong>circuit d’approbation</strong> différent.',
        },
        changeWorkspace: 'Changer d’espace de travail',
        set: 'définir',
        changed: 'modifié',
        removed: 'supprimé',
        transactionPending: 'Transaction en attente.',
        transactionPendingDescription: "Transaction en attente. L'enregistrement peut prendre quelques jours.",
        chooseARate: 'Sélectionnez un taux de remboursement par mile ou kilomètre pour l’espace de travail',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} au ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `Valide à partir du ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `Valide jusqu’au ${endDate}`,
        unapprove: 'Annuler l’approbation',
        unapproveReport: 'Retirer l’approbation de la note de frais',
        headsUp: 'Attention !',
        unapproveWithIntegrationWarning: (accountingIntegration: string) =>
            `Cette note de frais a déjà été exportée vers ${accountingIntegration}. La modifier peut entraîner des incohérences de données. Voulez-vous vraiment annuler l’approbation de cette note de frais ?`,
        reimbursable: 'remboursable',
        nonReimbursable: 'non remboursable',
        bookingPending: 'Cette réservation est en attente',
        bookingPendingDescription: 'Cette réservation est en attente, car elle n’a pas encore été payée.',
        bookingArchived: 'Cette réservation est archivée',
        bookingArchivedDescription: 'Cette réservation est archivée car la date du voyage est passée. Ajoutez une dépense pour le montant final si nécessaire.',
        attendees: 'Participants',
        totalPerAttendee: 'Par participant',
        whoIsYourAccountant: 'Qui est votre comptable ?',
        paymentComplete: 'Paiement terminé',
        time: 'Heure',
        startDate: 'Date de début',
        endDate: 'Date de fin',
        startTime: 'Heure de début',
        endTime: 'Heure de fin',
        deleteSubrate: 'Supprimer le sous-taux',
        deleteSubrateConfirmation: 'Voulez-vous vraiment supprimer ce sous-taux ?',
        quantity: 'Quantité',
        subrateSelection: 'Sélectionnez un sous-taux et saisissez une quantité.',
        qty: 'Qté',
        firstDayText: () => ({
            one: `Premier jour : 1 heure`,
            other: (count: number) => `Premier jour : ${count.toFixed(2)} heures`,
        }),
        lastDayText: () => ({
            one: `Dernier jour : 1 heure`,
            other: (count: number) => `Dernier jour : ${count.toFixed(2)} heures`,
        }),
        tripLengthText: () => ({
            one: `Voyage : 1 journée complète`,
            other: (count: number) => `Voyage : ${count} jours complets`,
        }),
        dates: 'Dates',
        rates: 'Taux',
        submitsTo: (name: string) => `Soumet à ${name}`,
        reject: {
            educationalTitle: 'Faut-il mettre en attente ou rejeter ?',
            educationalText: 'Si vous n’êtes pas prêt à approuver ou à payer une dépense, vous pouvez la mettre en attente ou la rejeter.',
            holdExpenseTitle: 'Mettre une dépense en attente pour demander plus de détails avant l’approbation ou le paiement.',
            approveExpenseTitle: 'Approuvez d’autres dépenses pendant que les dépenses en attente restent assignées à vous.',
            heldExpenseLeftBehindTitle: 'Les dépenses en attente sont laissées de côté lorsque vous approuvez une note de frais entière.',
            rejectExpenseTitle: 'Rejetez une dépense que vous n’avez pas l’intention d’approuver ou de payer.',
            reasonPageTitle: 'Rejeter la dépense',
            reasonPageDescription: "Expliquez pourquoi vous n'approuverez pas cette dépense.",
            rejectReason: 'Motif de rejet',
            markAsResolved: 'Marquer comme résolu',
            rejectedStatus: 'Cette dépense a été rejetée. Nous attendons que vous corrigiez les problèmes et la marquiez comme résolue pour permettre la soumission.',
            reportActions: {
                rejectedExpense: 'a rejeté cette dépense',
                markedAsResolved: 'a marqué le motif de rejet comme résolu',
            },
        },
        rejectReport: {
            title: 'Rejeter la note de frais',
            description: 'Expliquez pourquoi vous n’allez pas approuver cette note de frais :',
            rejectReason: 'Motif de rejet',
            selectTarget: 'Choisissez le membre vers qui renvoyer cette note de frais pour examen :',
            lastApprover: 'Dernier approbateur',
            submitter: 'Déclarant',
            rejectedReportMessage: 'Cette note de frais a été rejetée.',
            rejectedNextStep: 'Cette note de frais a été rejetée. En attente de votre action pour corriger les problèmes et la soumettre manuellement à nouveau.',
            selectMemberError: 'Sélectionnez un membre vers qui rejeter cette note de frais.',
            couldNotReject: 'La note de frais n’a pas pu être rejetée. Veuillez réessayer.',
            couldNotRejectExpense: 'La dépense n’a pas pu être rejetée, car elle a peut-être déjà été déplacée ou rejetée.',
        },
        moveExpenses: 'Déplacer vers le rapport',
        autoReport: 'Rapport automatique',
        autoReportDescription: 'Ajouter aux brouillons de rapports au nom de l’employé',
        moveExpensesMaxTransactionsError: `Les rapports sont limités à ${CONST.REPORT.MAX_TRANSACTIONS} dépenses. Veuillez en déplacer certaines vers un autre rapport.`,
        moveExpensesError:
            'Vous ne pouvez pas déplacer des frais de per diem vers des notes de frais d’autres espaces de travail, car les taux de per diem peuvent varier d’un espace de travail à l’autre.',
        submitReportTo: {
            sendExpense: 'Soumettez à n’importe qui',
            sendExpenseSubtitle: 'Invitez n’importe qui sur Expensify en utilisant son adresse e-mail ou son numéro de téléphone.',
            selectRecipientError: 'Sélectionnez ou saisissez un destinataire pour continuer.',
        },
        changeApprover: {
            title: 'Modifier l’approbateur',
            header: (workflowSettingLink: string) =>
                `Choisissez une option pour modifier l’approbateur de cette note de frais. (Mettez à jour vos <a href="${workflowSettingLink}">paramètres d’espace de travail</a> pour changer cela définitivement pour toutes les notes de frais.)`,
            changedApproverMessage: (managerID: number) => `a changé l'approbateur en <mention-user accountID="${managerID}"/>`,
            changedFinalApproverMessage: (managerID: number) => `a changé l'approbateur final en <mention-user accountID="${managerID}"/>`,
            reassignedApproverMessage: (managerID: number) => `a réaffecté l'approbateur à <mention-user accountID="${managerID}"/> via une mise à jour du flux de travail`,
            reassignedApprovalMessage: (newApproverID: number, previousApproverID?: number) =>
                previousApproverID
                    ? `a changé l'approbateur en <mention-user accountID="${newApproverID}"/>, a ignoré <mention-user accountID="${previousApproverID}"/>`
                    : `a changé l'approbateur en <mention-user accountID="${newApproverID}"/>`,
            actions: {
                addApprover: 'Ajouter un approbateur',
                addApproverSubtitle: 'Ajouter un approbateur supplémentaire au circuit d’approbation existant.',
                bypassApprovers: 'Ignorer les approbateurs',
                bypassApproversSubtitle: 'Vous désigner comme approbateur final et ignorer tous les approbateurs restants.',
                reassignApprover: 'Réattribuer l’approbateur',
                reassignApproverSubtitle: 'Ignorer l’approbateur actuel et désigner un nouvel approbateur.',
                reassignApproverPageHeader: 'Choisissez un approbateur remplaçant, puis suivez le reste du circuit d’approbation.',
            },
            addApprover: {
                subtitle: 'Choisissez un approbateur supplémentaire pour cette note de frais avant que nous la fassions passer par le reste du flux d’approbation.',
                bulkSubtitle: 'Choisissez un approbateur supplémentaire pour ces rapports avant que nous ne les transmettions pour le reste du flux de validation.',
            },
            bulkSubtitle: 'Choisissez une option pour changer l’approbateur de ces rapports.',
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `Cette note de frais a été envoyée à <mention-user>@${originalManager}</mention-user> au lieu de vous (son remplaçant de vacances), car vous n’êtes pas membre de la politique de cette note de frais`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `Cette note de frais vous a été envoyée au lieu de votre remplaçant pendant les vacances <mention-user>@${delegate}</mention-user>, car il n’est pas membre de la politique de cette note de frais`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `Cette note de frais a été envoyée à <mention-user>@${originalManager}</mention-user> au lieu de son remplaçant de vacances <mention-user>@${delegate}</mention-user>, car cette personne n’est pas membre de la politique de cette note de frais`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) =>
                `Cette note de frais a été envoyée à <mention-user>@${originalManager}</mention-user> pour approbation, car vous ne pouvez pas approuver vos propres notes de frais`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `Cette note de frais vous a été envoyée pour approbation, car votre remplaçant pour congés, <mention-user>@${delegate}</mention-user>, ne peut pas approuver ses propres notes de frais`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `Cette note de frais a été envoyée à <mention-user>@${originalManager}</mention-user> pour approbation, car son délégué de congés, <mention-user>@${delegate}</mention-user>, ne peut pas approuver ses propres notes de frais`,
        },
        chooseWorkspace: 'Choisir un espace de travail',
        routedDueToDEW: (to: string, reason?: string) => `note de frais acheminée vers ${to}${reason ? ` parce que ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `${count} heure @ ${rate} / heure`,
                other: `${count} heures @ ${rate} / heure`,
            }),
            hrs: 'h',
            hours: 'Heures',
            ratePreview: (rate: string) => `${rate} / heure`,
            amountTooLargeError: 'Le montant total est trop élevé. Réduisez le nombre d’heures ou diminuez le taux.',
        },
        correctRateError: 'Corrigez l’erreur de taux et réessayez.',
        AskToExplain: `. <a href="${CONST.CONCIERGE_EXPLAIN_LINK_PATH}">Expliquer<sparkles-icon/></a>`,
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge a associé cette dépense au fournisseur <strong>${vendorName}</strong>`,
        duplicateNonDefaultWorkspacePerDiemError:
            'Vous ne pouvez pas dupliquer les indemnités journalières entre plusieurs espaces de travail, car les taux peuvent différer d’un espace de travail à l’autre.',
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? 'a marqué la dépense comme « remboursable »' : 'a marqué la dépense comme « non remboursable »'),
            billable: (value: boolean) => (value ? 'a marqué la dépense comme « facturable »' : 'a marqué la dépense comme « non refacturable »'),
            tax: (value: string, isFirst: boolean) => (isFirst ? `définir le taux de taxe sur « ${value} »` : `taux de taxe à « ${value} »`),
            reportName: (value: string) => `a déplacé cette dépense vers la note de frais « ${value} »`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `définir ${field} sur « ${value} »` : `${field} à « ${value} »`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} via <a href="${route}">règles de dépenses personnelles</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} via <a href="${route}">règles d’espace de travail</a>`,
        },
        failedToAutoSubmitViaDEW: (reason: string) => `échec de la soumission de la note de frais via <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">soumissions différées</a>. ${reason}`,
        failedToSubmitViaDEW: (reason: string) => `échec de la soumission de la note de frais. ${reason}`,
        failedToAutoApproveViaDEW: (reason: string) =>
            `impossible d’approuver via les <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">règles de l’espace de travail</a>. ${reason}`,
        failedToApproveViaDEW: (reason: string) => `échec de l’approbation. ${reason}`,
        cannotDuplicateDistanceExpense: 'Vous ne pouvez pas dupliquer des dépenses de distance entre espaces de travail, car les taux peuvent différer d’un espace de travail à l’autre.',
        taxDisabledAlert: {
            title: 'Taxe désactivée',
            prompt: 'Activez le suivi des taxes dans l’espace de travail pour modifier les détails de la dépense ou supprimer la taxe de cette dépense.',
            confirmText: 'Supprimer la taxe',
        },
        bulkDuplicateLimit: `Vous pouvez dupliquer jusqu’à ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} dépenses à la fois. Veuillez sélectionner moins de dépenses et réessayer.`,
        deleted: 'Supprimé',
        deletePendingExpense: 'Supprimer la dépense en attente',
        deleteConfirmationPendingBYOC: 'Voulez-vous vraiment supprimer cette dépense ? Elle est en attente et nous pourrions l’importer à nouveau si elle est comptabilisée.',
        deleteConfirmationSomePendingBYOC: 'Voulez-vous vraiment supprimer ces dépenses ? Certaines sont en attente et nous pourrions les importer à nouveau si elles sont comptabilisées.',
        categoryDisabledAlert: {
            title: 'Catégorie désactivée',
            prompt: 'Activez les catégories dans l’espace de travail pour modifier les détails de la dépense ou supprimer la catégorie de cette dépense.',
            confirmText: 'Supprimer la catégorie',
        },
        tagDisabledAlert: {
            title: 'Tag désactivé',
            prompt: 'Active les tags dans l’espace de travail pour modifier les détails de la dépense ou supprimer le tag de cette dépense.',
            confirmText: 'Supprimer le tag',
        },
        undeletedExpense: 'a restauré cette dépense',
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `les taux kilométriques ont été mis à jour pour le nouvel espace de travail - ${policyName}`,
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} note de frais`,
                other: (count: number) => `${formattedCount ?? count} notes de frais`,
            };
        },
        payViaABA: 'Payer via ABA',
        missingABADepositAccount: ({name}: {name: string}) => `${name} n’a pas de compte bancaire en AUD. Veuillez lui demander d’en ajouter un, puis réessayez.`,
        submittersMissingABADepositAccount: 'Un ou plusieurs déclarants n’ont pas de compte bancaire en AUD. Veuillez leur demander d’en ajouter un, puis réessayez.',
        waitForABAFile: 'Veuillez patienter pendant que nous générons le fichier ABA.',
        successABAFile: "Votre fichier ABA a été généré ! S'il ne s'est pas téléchargé automatiquement, utilisez le bouton ci-dessous.",
        reportsWithNothingToPayViaABA: 'Une ou plusieurs notes de frais n’ont rien à payer et n’ont donc pas été incluses dans le fichier ABA.',
        reportsLeftOutOfABAFile: 'Une ou plusieurs notes de frais n’ont pas été incluses dans le fichier ABA. Veuillez réessayer plus tard.',
    },
    transactionMerge: {
        listPage: {
            header: 'Fusionner les dépenses',
            noEligibleExpenseFound: 'Aucune dépense admissible trouvée',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>Vous n'avez aucune dépense pouvant être fusionnée avec celle-ci. <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">En savoir plus</a> sur les dépenses éligibles.</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}: {reportName: string}) =>
                `Sélectionnez une <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">dépense éligible</a> à fusionner avec <strong>${reportName}</strong>.`,
        },
        receiptPage: {
            header: 'Sélectionner un reçu',
            pageTitle: 'Sélectionnez le reçu que vous souhaitez conserver :',
        },
        detailsPage: {
            header: 'Sélectionner les détails',
            pageTitle: 'Sélectionnez les détails que vous souhaitez conserver :',
            noDifferences: 'Aucune différence trouvée entre les transactions',
            pleaseSelectError: ({field}: {field: string}) => {
                const article = startsWithVowel(field) ? 'un' : 'un';
                return `Veuillez sélectionner ${article} ${field}`;
            },
            pleaseSelectAttendees: 'Veuillez sélectionner les participants',
            selectAllDetailsError: 'Sélectionnez tous les détails avant de continuer.',
        },
        confirmationPage: {
            header: 'Confirmer les détails',
            pageTitle: 'Confirmez les informations que vous conservez. Les informations que vous ne conservez pas seront supprimées.',
            confirmButton: 'Fusionner les dépenses',
        },
    },
    share: {
        shareToExpensify: 'Partager à Expensify',
        messageInputLabel: 'Message',
    },
    notificationPreferencesPage: {
        header: 'Préférences de notification',
        label: 'M’avertir en cas de nouveaux messages',
        notificationPreferences: {
            always: 'Immédiatement',
            daily: 'Quotidien',
            mute: 'Couper le son',
            hidden: 'Masqué',
        },
    },
    loginField: {
        numberHasNotBeenValidated: 'Le numéro n’a pas été validé. Cliquez sur le bouton pour renvoyer le lien de validation par SMS.',
        emailHasNotBeenValidated: 'L’e-mail n’a pas été validé. Cliquez sur le bouton pour renvoyer le lien de validation par SMS.',
    },
    avatarWithImagePicker: {
        uploadPhoto: 'Télécharger une photo',
        removePhoto: 'Supprimer la photo',
        editImage: 'Modifier la photo',
        viewPhoto: 'Voir la photo',
        imageUploadFailed: 'Échec du téléversement de l’image',
        deleteWorkspaceError: 'Désolé, un problème inattendu est survenu lors de la suppression de l’avatar de votre espace de travail',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `L’image sélectionnée dépasse la taille maximale de téléversement de ${maxUploadSizeInMB} Mo.`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `Veuillez téléverser une image plus grande que ${minHeightInPx}x${minWidthInPx} pixels et plus petite que ${maxHeightInPx}x${maxWidthInPx} pixels.`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `La photo de profil doit être de l’un des types suivants : ${allowedExtensions.join(', ')}.`,
    },
    avatarPage: {
        title: 'Modifier la photo de profil',
        upload: 'Téléverser',
        uploadPhoto: 'Télécharger une photo',
        selectAvatar: 'Sélectionner un avatar',
        choosePresetAvatar: 'Ou choisir un avatar personnalisé',
    },
    modal: {
        backdropLabel: 'Arrière-plan de la fenêtre modale',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `En attente que <strong>vous</strong> ajoutiez des dépenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `En attente que <strong>${actor}</strong> ajoute des dépenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `En attente qu’un administrateur ajoute des dépenses.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `En attente que <strong>vous</strong> soumettiez des dépenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `En attente que <strong>${actor}</strong> soumette des dépenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `En attente qu’un administrateur soumette des dépenses.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `En attente que <strong>vous</strong> marquiez ceci comme terminé.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `En attente que <strong>${actor}</strong> marque ceci comme terminé.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `En attente qu’un administrateur marque ceci comme terminé.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `Aucune autre action requise !`,
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `Modifiez l’espace de travail de la note de frais pour effectuer d’autres actions.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) =>
                `Vous ne pouvez qu’approuver dans cet espace de travail. Déplacez cette note de frais vers un autre espace pour la soumettre.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `Compte bancaire en ${requiredDepositCurrency}` : 'compte bancaire';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `En attente que <strong>vous</strong> ajoutiez un(e) ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `En attente que <strong>${actor}</strong> ajoute un(e) ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `En attente qu’un administrateur ajoute un ${account}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `le ${eta} de chaque mois` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `En attente de la soumission automatique de vos dépenses${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `En attente que les dépenses de <strong>${actor}</strong> soient automatiquement soumises${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `En attente de la soumission automatique des dépenses d’un administrateur${formattedETA}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `En attente que <strong>vous</strong> corrigiez les problèmes.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `En attente que <strong>${actor}</strong> corrige les problèmes.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `En attente qu’un administrateur corrige les problèmes.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `En attente de <strong>votre</strong> approbation de la facture.` : `En attente de <strong>votre</strong> approbation des dépenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `En attente de l’approbation de la facture par <strong>${actor}</strong>.` : `En attente de l’approbation des dépenses par <strong>${actor}</strong>.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `En attente de l’approbation de la facture par un administrateur.` : `En attente de l'approbation des dépenses par un administrateur.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `En attente que <strong>vous</strong> exportiez cette note de frais.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `En attente que <strong>${actor}</strong> exporte cette note de frais.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `En attente qu’un administrateur exporte cette note de frais.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `En attente que <strong>vous</strong> payiez cette facture.` : `En attente que <strong>vous</strong> payiez les dépenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `En attente du paiement de cette facture par <strong>${actor}</strong>.` : `En attente que <strong>${actor}</strong> paie les dépenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `En attente qu’un administrateur paie cette facture.` : `En attente qu’un administrateur paie les dépenses.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `d’ici ${eta}` : ` ${eta}`;
                }
                return `En attente de la finalisation du paiement${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `d’ici ${eta}` : ` ${eta}`;
                }
                return `En attente de la fin du traitement du paiement annulé${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `Paiement en attente, attendez une autre mise à jour.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `Oups ! Il semble que vous soumettiez cette note de frais à <strong>vous-même</strong>. L’approbation de vos propres notes de frais est <strong>interdite</strong> par votre espace de travail. Veuillez soumettre cette note de frais à une autre personne ou contacter votre administrateur pour changer la personne à qui vous soumettez.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Cette note de frais a été rejetée. Nous attendons que <strong>vous</strong> corrigiez les problèmes et la soumettiez manuellement à nouveau.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Cette note de frais a été rejetée. En attente que <strong>${actor}</strong> corrige les problèmes et la soumette manuellement à nouveau.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Cette note de frais a été rejetée. En attente qu’un administrateur corrige les problèmes et la soumette manuellement à nouveau.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) =>
                `En attente que vous corrigiez les problèmes. Vos administrateurs ont restreint la soumission des dépenses comportant des violations.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Cette note de frais ne peut pas être soumise. Veuillez examiner les commentaires pour la résoudre.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Cette note de frais ne peut pas être approuvée. Veuillez examiner les commentaires pour résoudre le problème.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) =>
                `Nous attendons que vous soyez de nouveau en ligne pour déterminer les prochaines étapes.`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: 'bientôt',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: 'plus tard aujourd’hui',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: 'dimanche',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: 'les 1er et 16 de chaque mois',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: 'le dernier jour ouvrable du mois',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: 'le dernier jour du mois',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: 'à la fin de votre voyage',
        },
        scheduleEta: {
            weekly: {monday: 'lundi', tuesday: 'mardi', wednesday: 'mercredi', thursday: 'jeudi', friday: 'vendredi', saturday: 'samedi', sunday: 'dimanche'},
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `les ${firstDay} et ${secondDay} de chaque mois`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `le ${firstDay} et le dernier jour de chaque mois`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'le dernier lundi du mois',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'le dernier mardi du mois',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'le dernier mercredi du mois',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'le dernier jeudi du mois',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'le dernier vendredi du mois',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'le dernier samedi du mois',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'le dernier dimanche du mois',
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: 'Cette note de frais sera exportée après l’approbation finale.',
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: 'Les dépenses remboursables seront exportées lorsque cette note de frais sera payée.',
        },
    },
    profilePage: {
        profile: 'Profil',
        preferredPronouns: 'Pronoms préférés',
        selectYourPronouns: 'Sélectionnez vos pronoms',
        selfSelectYourPronoun: 'Choisissez vos pronoms vous‑même',
        emailAddress: 'Adresse e-mail',
        setMyTimezoneAutomatically: 'Régler automatiquement mon fuseau horaire',
        timezone: 'Fuseau horaire',
        invalidFileMessage: 'Fichier non valide. Veuillez essayer avec une autre image.',
        avatarUploadFailureMessage: 'Une erreur s’est produite lors du téléchargement de l’avatar. Veuillez réessayer.',
        online: 'En ligne',
        offline: 'Hors ligne',
        syncing: 'Synchronisation en cours',
        profileAvatar: 'Avatar de profil',
        customInstructions: 'Instructions personnalisées',
        copilotIntoAccount: 'Copilot dans le compte',
        seeChatHistory: 'Voir l’historique de discussion',
        viewAgentHistory: 'Voir l’historique de l’agent',
        publicSection: {
            title: 'Public',
            subtitle: 'Ces informations sont affichées sur votre profil public. Tout le monde peut les voir.',
        },
        privateSection: {
            title: 'Privé',
            subtitle: 'Ces informations sont utilisées pour les déplacements et les paiements. Elles n’apparaissent jamais sur votre profil public.',
        },
        aiPromptSection: {
            title: 'Invite IA',
            subtitle: 'Rédiger des instructions personnalisées',
            prompt: 'Invite',
            editPrompt: "Modifier l'invite",
            promptCannotBeEmpty: "L'invite ne peut pas être vide",
            saved: 'Enregistré',
        },
    },
    securityPage: {title: 'Sécurité', subtitle: 'Protégez votre compte.', goToSecurity: 'Revenir à la page de sécurité'},
    shareCodePage: {
        title: 'Votre code',
        subtitle: 'Invitez des membres sur Expensify en partageant votre code QR personnel ou votre lien de parrainage.',
    },
    pronounsPage: {
        pronouns: 'Pronoms',
        isShownOnProfile: 'Vos pronoms sont affichés sur votre profil.',
        placeholderText: 'Recherchez pour voir les options',
    },
    contacts: {
        contactMethods: 'Moyens de contact',
        featureRequiresValidate: 'Cette fonctionnalité exige que vous validiez votre compte.',
        validateAccount: 'Validez votre compte',
        helpText: ({email}: {email: string}) =>
            `Ajoutez d'autres moyens de vous connecter et d'envoyer des reçus à Expensify.<br/><br/>Ajoutez une adresse e-mail pour transférer des reçus à <a href="mailto:${email}">${email}</a> ou ajoutez un numéro de téléphone pour envoyer des reçus par SMS au 47777 (numéros américains uniquement).`,
        pleaseVerify: 'Veuillez vérifier cette méthode de contact.',
        getInTouch: 'Nous utiliserons cette méthode pour vous contacter.',
        enterSecurityCode: (contactMethod: string) => `Veuillez saisir le code de sécurité envoyé à ${contactMethod}. Il devrait arriver d’ici une à deux minutes.`,
        setAsDefault: 'Définir par défaut',
        yourDefaultContactMethod:
            'C’est votre méthode de contact par défaut actuelle. Avant de pouvoir la supprimer, vous devez choisir une autre méthode de contact et cliquer sur « Définir comme par défaut ».',
        removeContactMethod: 'Supprimer la méthode de contact',
        removeAreYouSure: 'Voulez-vous vraiment supprimer ce moyen de contact ? Cette action est irréversible.',
        failedNewContact: 'Échec de l’ajout de ce moyen de contact.',
        genericFailureMessages: {
            requestContactMethodValidateCode: 'Échec de l’envoi d’un nouveau code de sécurité. Veuillez patienter un peu et réessayer.',
            validateSecondaryLogin: 'Code de sécurité incorrect ou non valide. Veuillez réessayer ou demander un nouveau code.',
            deleteContactMethod: "Échec de la suppression du moyen de contact. Veuillez contacter Concierge pour obtenir de l'aide.",
            setDefaultContactMethod: 'Échec de la définition d’une nouvelle méthode de contact par défaut. Veuillez contacter Concierge pour obtenir de l’aide.',
            addContactMethod: 'Échec de l’ajout de ce moyen de contact. Veuillez contacter Concierge pour obtenir de l’aide.',
            enteredMethodIsAlreadySubmitted: 'Ce moyen de contact existe déjà',
            passwordRequired: 'mot de passe requis.',
            contactMethodRequired: 'Le moyen de contact est obligatoire',
            invalidContactMethod: 'Méthode de contact invalide',
        },
        newContactMethod: 'Nouveau moyen de contact',
        goBackContactMethods: 'Revenir aux méthodes de contact',
        integrationServerLogin: {
            title: 'Intégrations',
            description: 'Utilisé pour l’API Integration Server.',
            removeDescription: 'Supprimer cet identifiant révoquera l’accès de l’API Integration Server.',
            partnerDescription: ({partnerName}: {partnerName: string}) => `Utilisé pour l’intégration ${partnerName}.`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `Supprimer cet identifiant révoquera l’accès de l’intégration ${partnerName}.`,
        },
        yourDefaultContactMethodRestrictedSwitch: 'Ceci est votre méthode de contact par défaut actuelle. Votre entreprise a restreint sa suppression ou sa modification.',
    },
    pronouns: {
        coCos: 'Copropriétaire / Cosigner',
        eEyEmEir: 'E / Ey / Em / Eir',
        faeFaer: 'Fae / Faer',
        heHimHis: 'Il / Lui / Son',
        heHimHisTheyThemTheirs: 'Il / Lui / Son / Iel / Iel / Sien',
        sheHerHers: 'Elle / Elle / Elle',
        sheHerHersTheyThemTheirs: 'Elle / La / Sienne / Iel / La / Sienne',
        merMers: 'Wed / Weds',
        neNirNirs: 'Ne / Nir / Nirs',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: 'Par / Pers.',
        theyThemTheirs: 'Iel / Iel / Sien·ne',
        thonThons: 'Tuna / Tunas',
        veVerVis: 'Ve / Ver / Vis',
        viVir: 'Vi / Vir',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Ze / Hir',
        callMeByMyName: 'Appelle-moi par mon nom',
    },
    displayNamePage: {
        headerTitle: 'Nom d’affichage',
        isShownOnProfile: 'Votre nom d’affichage est affiché sur votre profil.',
        isShownOnMemberProfile: 'Le nom d’affichage apparaîtra sur le profil du membre. Une fois enregistré, seul le membre pourra le modifier.',
    },
    timezonePage: {
        timezone: 'Fuseau horaire',
        isShownOnProfile: 'Votre fuseau horaire est indiqué sur votre profil.',
        getLocationAutomatically: 'Déterminer automatiquement votre position',
    },
    updateRequiredView: {
        updateRequired: 'Mise à jour requise',
        pleaseInstall: 'Veuillez mettre à jour vers la dernière version de New Expensify',
        pleaseInstallExpensifyClassic: 'Veuillez installer la dernière version d’Expensify',
        toGetLatestChanges: 'Sur mobile, téléchargez et installez la dernière version. Sur le web, actualisez votre navigateur.',
        newAppNotAvailable: 'Mettez à jour maintenant et vous nous remercierez plus tard.',
        updateAvailable: 'Mise à jour disponible',
        pleaseRefresh: 'Veuillez actualiser cette page pour obtenir la dernière version d’Expensify.',
        refreshPage: 'Actualiser la page',
    },
    initialSettingsPage: {
        about: 'À propos',
        aboutPage: {
            description: 'La nouvelle application Expensify est créée par une communauté de développeurs open source du monde entier. Aidez-nous à construire l’avenir d’Expensify.',
            appDownloadLinks: 'Liens de téléchargement de l’application',
            viewKeyboardShortcuts: 'Afficher les raccourcis clavier',
            viewTheCode: 'Afficher le code',
            viewOpenJobs: 'Afficher les postes ouverts',
            reportABug: 'Signaler un bug',
            troubleshoot: 'Dépanner',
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
            clearCacheAndRestart: 'Vider le cache et redémarrer',
            description:
                '<muted-text>Utilisez les outils ci-dessous pour vous aider à diagnostiquer les problèmes avec Expensify. Si vous rencontrez des problèmes, veuillez <concierge-link>soumettre un bug</concierge-link>.</muted-text>',
            confirmResetDescription: 'Tous les brouillons de messages non envoyés seront perdus, mais le reste de vos données est en sécurité.',
            resetAndRefresh: 'Réinitialiser et actualiser',
            clientSideLogging: 'Journalisation côté client',
            noLogsToShare: 'Aucun journal à partager',
            useProfiling: 'Utiliser le profilage',
            profileTrace: 'Profil de trace',
            results: 'Résultats',
            testingPreferences: 'Préférences de test',
            server: 'Serveur',
            servers: {
                production: {label: 'Production', description: "L'environnement en direct que voient les vrais utilisateurs"},
                staging: {label: 'Préproduction', description: 'Copie de la production. Utilisée pour la validation finale'},
                qa: {label: 'QA', description: 'Environnement expérimental utilisé pour les tests'},
            },
            serverPinnedDescription: 'Cette version communique toujours avec un seul serveur, il est donc impossible de le changer ici.',
            forceOffline: 'Forcer le mode hors ligne',
            simulatePoorConnection: 'Simuler une mauvaise connexion Internet',
            simulateFailingNetworkRequests: 'Simuler l’échec des requêtes réseau',
            authenticationStatus: 'Statut d’authentification',
            deviceCredentials: 'Identifiants de l’appareil',
            invalidate: 'Invalider',
            destroy: 'Détruire',
            maskExportOnyxStateData: 'Masquer les données fragiles des membres lors de l’export de l’état Onyx',
            exportOnyxState: 'Exporter l’état Onyx',
            importOnyxState: 'Importer l’état Onyx',
            testCrash: 'Test de crash',
            resetToOriginalState: 'Réinitialiser à l’état d’origine',
            usingImportedState: 'Vous utilisez un état importé. Appuyez ici pour l’effacer.',
            debugMode: 'Mode débogage',
            invalidFile: 'Fichier invalide',
            invalidFileDescription: 'Le fichier que vous tentez d’importer n’est pas valide. Veuillez réessayer.',
            invalidateWithDelay: 'Invalider avec délai',
            leftHandNavCache: 'Cache de la navigation de gauche',
            clearleftHandNavCache: 'Effacer',
            softKillTheApp: 'Arrêter l’application en douceur',
            testBusinessBankAccount: 'Tester le compte bancaire professionnel en USD',
            testPersonalBankAccount: 'Tester le compte bancaire personnel en USD',
            kill: 'Tuer',
            sentryDebug: 'Débogage Sentry',
            sentrySendDescription: 'Envoyer les données à Sentry',
            sentryDebugDescription: 'Journaliser les requêtes Sentry dans la console',
            sentryHighlightedSpanOps: 'Noms de segments surlignés',
            sentryHighlightedSpanOpsPlaceholder: 'ui.interaction.clic, navigation, ui.chargement',
            showBranchNameInTitle: 'Afficher le nom de la branche dans le titre du navigateur',
            hideEnvironmentBadge: 'Masquer le badge d’environnement',
            betaOverrides: 'Remplacements de bêtas',
            betaOverridesDescription:
                "Les remplacements ne s'appliquent qu'à cet appareil et n'affectent que les vérifications côté frontend. Une bêta ne conserve un remplacement que tant qu'il diffère des bêtas de votre compte ; la rebasculer supprime donc le remplacement. « Réinitialiser tous les remplacements » rétablit les valeurs de votre compte. Certaines bêtas sont aussi contrôlées par le backend et peuvent donc échouer au niveau de la requête.",
            resetAllOverrides: 'Réinitialiser tous les remplacements',
            overridden: 'Remplacée',
            qaAuth: 'Authentification QA (Cloudflare)',
            qaAuthRunProbe: 'Lancer le test',
            qaAuthSession: 'Session d’authentification QA',
            qaAuthClearSession: 'Effacer la session',
            qaAuthStatusSuccess: 'Sonde réussie',
            qaAuthStatusReauthRequired: 'Session expirée — relancez pour vous connecter',
            qaAuthStatusSignInFailed: 'La connexion n’a pas abouti — relancez pour réessayer',
            qaAuthStatusError: 'Sonde échouée',
        },
        security: 'Sécurité',
        signOut: 'Se déconnecter',
        restoreStashed: 'Restaurer la connexion mise de côté',
        signOutConfirmationText: 'Vous perdrez toutes les modifications hors ligne si vous vous déconnectez.',
        saveReceiptsConfirmation: {
            title: 'Enregistrer vos reçus ?',
            prompt: ({count}: {count: number}) => ({
                one: `${count} reçu est encore en cours de téléchargement. Si vous vous déconnectez maintenant, nous l'enregistrerons dans vos photos pour que vous puissiez l'ajouter à une nouvelle dépense plus tard.`,
                other: `${count} reçus sont encore en cours de téléchargement. Si vous vous déconnectez maintenant, nous les enregistrerons dans vos photos pour que vous puissiez les ajouter à une nouvelle dépense plus tard.`,
            }),
            confirm: 'Enregistrer et se déconnecter',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: 'Enregistrer vos reçus ?',
            prompt: ({count}: {count: number}) => ({
                one: `${count} reçu est encore en cours de téléchargement. Si vous vous déconnectez maintenant, nous l'enregistrerons dans vos photos pour que vous puissiez l'ajouter à une nouvelle dépense plus tard. Vous perdrez toutes les autres modifications hors ligne.`,
                other: `${count} reçus sont encore en cours de téléchargement. Si vous vous déconnectez maintenant, nous les enregistrerons dans vos photos pour que vous puissiez les ajouter à une nouvelle dépense plus tard. Vous perdrez toutes les autres modifications hors ligne.`,
            }),
            confirm: 'Enregistrer et se déconnecter',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `Lisez les <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Conditions d'utilisation</a> et la <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Politique de confidentialité</a>.`,
        help: 'Aide',
        whatIsNew: 'Quoi de neuf',
        accountSettings: 'Paramètres du compte',
        account: 'Compte',
        general: 'Général',
        talkToAHuman: 'Parler à une personne',
        helpPage: {
            title: 'Aide et assistance',
            description: 'Nous sommes là pour vous aider, à toute heure.',
            talkToAHumanDescription: 'Obtenez de l’aide d’une vraie personne',
            helpSite: "Site d'aide",
            helpSiteDescription: 'Articles, tutoriels et plus',
            conciergeChat: 'Concierge',
            conciergeChatDescription: 'Votre agent IA personnel',
            accountManager: 'Gestionnaire de compte',
            yourAccountManager: 'Votre chargé de compte',
            accountManagerDescription: 'Poser des questions et obtenir l’assistance client',
            partnerManager: 'Gestionnaire Partenaires',
            yourPartnerManager: 'Votre gestionnaire partenaire',
            partnerManagerDescription: 'Optimisez votre partenariat et stimulez les recommandations',
            guideDescription: 'Votre chargé de compte',
            approvedPartnerTeamTitle: 'Rencontrez l’équipe de votre partenaire Approved!',
            approvedPartnerTeamDescription:
                'Une équipe dédiée, centrée sur la croissance de votre cabinet, l’intégration plus rapide de vos clients et un accompagnement d’experts dès que vous en avez besoin.',
            accountExecutive: 'Responsable de compte',
            accountExecutiveDescription: 'Configurer les clients avec succès',
            moreResources: 'Plus de ressources',
        },
    },
    closeAccountPage: {
        closeAccount: 'Fermer le compte',
        reasonForLeavingPrompt: 'Nous serions désolés de vous voir partir ! Pourriez-vous nous dire pourquoi, afin que nous puissions nous améliorer ?',
        enterMessageHere: 'Saisissez le message ici',
        closeAccountWarning: 'La fermeture de votre compte est irréversible.',
        closeAccountPermanentlyDeleteData: 'Voulez-vous vraiment supprimer votre compte ? Cela supprimera définitivement toutes les dépenses en attente.',
        enterDefaultContactToConfirm: 'Veuillez saisir votre méthode de contact par défaut pour confirmer que vous souhaitez fermer votre compte. Votre méthode de contact par défaut est :',
        enterDefaultContact: 'Saisissez votre méthode de contact par défaut',
        defaultContact: 'Mode de contact par défaut :',
        enterYourDefaultContactMethod: 'Veuillez saisir votre méthode de contact par défaut pour fermer votre compte.',
    },
    mergeAccountsPage: {
        mergeAccount: 'Fusionner les comptes',
        accountDetails: {
            accountToMergeInto: (login: string) => `Saisissez le compte que vous souhaitez fusionner avec <strong>${login}</strong>.`,
            notReversibleConsent: 'Je comprends que cette action est irréversible',
        },
        accountValidate: {
            confirmMerge: 'Voulez-vous vraiment fusionner les comptes ?',
            mergeIsIrreversible: (login: string) =>
                `La fusion de vos comptes est irréversible. Toutes les dépenses et notes de frais de <strong>${login}</strong>, y compris les brouillons et les dépenses non déclarées, seront déplacées vers le compte que vous conservez.`,
            enterSecurityCode: (login: string) => `Pour continuer, veuillez saisir le code de sécurité envoyé à <strong>${login}</strong>.`,
            errors: {
                incorrectSecurityCode: 'Code de sécurité incorrect ou non valide. Veuillez réessayer ou demander un nouveau code.',
                fallback: 'Un problème est survenu. Veuillez réessayer plus tard.',
            },
        },
        mergeSuccess: {
            accountsMerged: 'Comptes fusionnés !',
            description: (from: string, to: string) =>
                `<muted-text><centered-text>Vous avez fusionné avec succès toutes les données de <strong>${from}</strong> dans <strong>${to}</strong>. À l'avenir, vous pouvez utiliser l'un ou l'autre identifiant pour ce compte.</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: 'Nous y travaillons',
            limitedSupport: 'Nous ne prenons pas encore en charge la fusion de comptes sur le nouveau Expensify. Veuillez effectuer cette action sur Expensify Classic à la place.',
            reachOutForHelp: "<muted-text><centered-text>N'hésitez pas à <concierge-link>contacter Concierge</concierge-link> si vous avez des questions&nbsp;!</centered-text></muted-text>",
            goToExpensifyClassic: 'Aller à Expensify Classic',
        },
        mergePendingDomainAdmin: {
            heading: 'E-mail avec domaine restreint',
            description: '<muted-text><centered-text>Un administrateur de domaine a été informé pour approuver la demande de fusion de comptes.</centered-text></muted-text>',
            gotIt: 'Compris',
        },
        mergeFailureSAMLDomainControlDescription: (email: string) =>
            `<muted-text><centered-text>Vous ne pouvez pas fusionner <strong>${email}</strong> car il est géré par <strong>${email.split('@').at(1) ?? ''}</strong>. Veuillez <concierge-link>contacter Concierge</concierge-link> pour obtenir de l’aide.</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email: string) =>
            `<muted-text><centered-text>Vous ne pouvez pas fusionner <strong>${email}</strong> avec d’autres comptes, car l’administrateur de votre domaine l’a défini comme identifiant principal. Veuillez plutôt fusionner les autres comptes avec celui-ci.</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email: string) =>
                `<muted-text><centered-text>Vous ne pouvez pas fusionner les comptes, car <strong>${email}</strong> a l’authentification à deux facteurs (2FA) activée. Veuillez désactiver la 2FA pour <strong>${email}</strong>, puis réessayer.</centered-text></muted-text>`,
            learnMore: 'En savoir plus sur la fusion de comptes.',
        },
        mergeFailureAccountLockedDescription: (email: string) =>
            `<muted-text><centered-text>Vous ne pouvez pas fusionner <strong>${email}</strong> car il est verrouillé. Veuillez <concierge-link>contacter Concierge</concierge-link> pour obtenir de l'aide.</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email: string, contactMethodLink: string) =>
            `<muted-text><centered-text>Vous ne pouvez pas fusionner les comptes, car <strong>${email}</strong> n’a pas de compte Expensify. Veuillez plutôt <a href="${contactMethodLink}">l’ajouter comme méthode de contact</a>.</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email: string) =>
            `<muted-text><centered-text>Vous ne pouvez pas fusionner le compte <strong>${email}</strong> dans d’autres comptes. Veuillez plutôt fusionner les autres comptes dans celui-ci.</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email: string) =>
            `<muted-text><centered-text>Vous ne pouvez pas fusionner de comptes avec <strong>${email}</strong>, car ce compte est propriétaire d’une relation de facturation ayant fait l’objet d’une facture.</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: 'Réessayez plus tard',
            description: 'Il y a eu trop de tentatives de fusion de comptes. Veuillez réessayer ultérieurement.',
        },
        mergeFailureUnvalidatedAccount: {
            description: "Vous ne pouvez pas fusionner avec d'autres comptes, car il n'est pas validé. Veuillez valider le compte et réessayer.",
        },
        mergeFailureSelfMerge: {
            description: 'Vous ne pouvez pas fusionner un compte avec lui-même.',
        },
        mergeFailureGenericHeading: 'Impossible de fusionner les comptes',
    },
    lockAccountPage: {
        reportSuspiciousActivity: 'Signaler une activité suspecte',
        lockAccount: 'Verrouiller le compte',
        lockMyAccount: 'Verrouiller mon compte',
        unlockAccount: 'Déverrouiller le compte',
        findYourSituation: 'La plupart des problèmes ne nécessitent pas de verrouiller votre compte ! Trouvez votre situation ci-dessous :',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">Carte perdue ou frais inconnus</a> : Annulez votre carte et contactez Concierge pour contester les transactions inconnues.',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">Accès non autorisé au compte</a> : Verrouillez votre compte ci-dessous. Cela bloque les nouvelles transactions Carte Expensify, les commandes de carte et les modifications de compte. Si vous êtes administrateur de domaine, cela met également en pause toute l’activité de carte au niveau du domaine et les actions des administrateurs.',
        securityTeamFollowUp: 'Notre équipe de sécurité effectuera un suivi depuis <a href="mailto:risk@expensify.com">risk@expensify.com</a> après le verrouillage.',
        areYouSure: 'Voulez-vous vraiment verrouiller votre compte Expensify ?',
        onceLocked: 'Une fois verrouillé, votre compte sera restreint en attendant une demande de déverrouillage et un contrôle de sécurité',
        unlockTitle: 'Nous avons bien reçu votre demande',
        unlockDescription: 'Nous examinerons le compte pour vérifier qu’il est sûr de le déverrouiller et nous vous contacterons via Concierge si nous avons des questions.',
    },
    failedToLockAccountPage: {
        failedToLockAccount: 'Échec du verrouillage du compte',
        failedToLockAccountDescription: `Nous n’avons pas pu verrouiller votre compte. Veuillez discuter avec Concierge pour résoudre ce problème.`,
        chatWithConcierge: 'Discuter avec Concierge',
    },
    unlockAccountPage: {
        accountLocked: 'Compte verrouillé',
        yourAccountIsLocked: 'Votre compte est verrouillé',
        chatToConciergeToUnlock: 'Discutez avec Concierge pour résoudre vos problèmes de sécurité et déverrouiller votre compte.',
        chatWithConcierge: 'Discuter avec Concierge',
    },
    deviceManagementPage: {
        title: 'Gestion des appareils',
        description:
            'Gérez tous les appareils sur lesquels vous vous êtes connecté avec votre compte Expensify. <a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">En savoir plus</a>.',
        revoke: 'Révoquer',
        unknownDevice: 'Appareil Inconnu',
        signOutAllDevices: 'Se déconnecter de tous les appareils',
        signOutAllDevicesConfirmation: 'Vous serez déconnecté de tous les appareils, y compris celui-ci. Vous devrez vous reconnecter pour utiliser Expensify.',
        signOutAllDevicesError: 'Nous n’avons pas pu vous déconnecter de tous les appareils. Veuillez réessayer.',
        signOutAllDevicesSuccess: 'Vous avez été déconnecté de tous les appareils.',
    },
    twoFactorAuth: {
        headerTitle: 'Authentification à deux facteurs',
        twoFactorAuthEnabled: 'Authentification à deux facteurs activée',
        whatIsTwoFactorAuth:
            'L’authentification à deux facteurs (2FA) permet de sécuriser votre compte. Lors de la connexion, vous devrez saisir un code généré par votre application d’authentification préférée.',
        disableTwoFactorAuth: 'Désactiver l’authentification à deux facteurs',
        explainProcessToRemove: 'Pour désactiver l’authentification à deux facteurs (2FA), veuillez saisir un code valide depuis votre application d’authentification.',
        explainProcessToRemoveWithRecovery: 'Pour désactiver l’authentification à deux facteurs (2FA), veuillez saisir un code de récupération valide.',
        disabled: 'L’authentification à deux facteurs est maintenant désactivée',
        noAuthenticatorApp: 'Vous n’aurez plus besoin d’une application d’authentification pour vous connecter à Expensify.',
        stepCodes: 'Codes de récupération',
        keepCodesSafe: 'Conservez ces codes en lieu sûr !',
        codesLoseAccess: Str.dedent(`
            Si vous perdez l’accès à votre application d’authentification et que vous n’avez pas ces codes, vous serez bloqué hors de votre compte.<br><br>
            <strong>Remarque</strong> : L’activation de la 2FA vous déconnecte de toutes les autres sessions.
        `),
        stepVerify: 'Vérifier',
        scanCode: 'Scannez le code QR à l’aide de votre',
        authenticatorApp: 'application d’authentification',
        addKey: 'Ou ajoutez cette clé secrète à votre application d’authentification :',
        enterCode: 'Saisissez ensuite le code à six chiffres généré par votre application d’authentification.',
        secretKey: 'clé secrète',
        stepSuccess: 'Terminé',
        enabled: 'Authentification à deux facteurs activée',
        congrats: 'Félicitations ! Vous bénéficiez désormais de cette sécurité supplémentaire.',
        copy: 'Copier',
        disable: 'Désactiver',
        enableTwoFactorAuth: 'Activer l’authentification à deux facteurs',
        pleaseEnableTwoFactorAuth: 'Veuillez activer l’authentification à deux facteurs.',
        twoFactorAuthIsRequiredDescription: 'Pour des raisons de sécurité, Xero exige une authentification à deux facteurs pour connecter l’intégration.',
        twoFactorAuthIsRequiredForAdminsHeader: 'Authentification à deux facteurs requise',
        twoFactorAuthIsRequiredForAdminsTitle: 'Veuillez activer l’authentification à deux facteurs',
        twoFactorAuthIsRequiredXero: 'Votre connexion comptable Xero nécessite une authentification à deux facteurs.',
        twoFactorAuthIsRequiredCompany: 'Votre entreprise exige l’authentification à deux facteurs (2FA).',
        twoFactorAuthCannotDisable: 'Impossible de désactiver la 2FA',
        twoFactorAuthRequired: 'L’authentification à deux facteurs (2FA) est requise pour votre connexion Xero et ne peut pas être désactivée.',
        replaceDevice: 'Remplacer l’appareil',
        replaceDeviceTitle: 'Remplacer l’appareil d’authentification à deux facteurs',
        verifyOldDeviceTitle: 'Vérifier l’ancien appareil',
        verifyOldDeviceDescription: 'Saisissez le code à six chiffres de votre application d’authentification actuelle pour confirmer que vous y avez accès.',
        verifyOldDeviceDescriptionWithRecovery: 'Saisissez un code de récupération valide pour confirmer que vous avez accès à votre compte.',
        verifyNewDeviceTitle: 'Configurer un nouvel appareil',
        verifyNewDeviceDescription: 'Scannez le code QR avec votre nouvel appareil, puis saisissez le code pour terminer la configuration.',
        downloadCodes: 'Télécharger les codes',
        copyCodes: 'Copier les codes',
        enable2FA: 'Activer',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: 'Veuillez saisir votre code de récupération',
            incorrectRecoveryCode: 'Code de récupération incorrect. Veuillez réessayer.',
        },
        useRecoveryCode: 'Utiliser le code de récupération',
        recoveryCode: 'Code de récupération',
        use2fa: 'Utiliser le code d’authentification à deux facteurs',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: 'Veuillez saisir votre code d’authentification à deux facteurs',
            incorrect2fa: 'Code d’authentification à deux facteurs incorrect. Veuillez réessayer.',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: 'Mot de passe mis à jour !',
        allSet: 'Tout est prêt. Conservez votre nouveau mot de passe en lieu sûr.',
    },
    privateNotes: {
        title: 'Notes privées',
        personalNoteMessage: 'Conservez des notes sur cette discussion ici. Vous êtes la seule personne qui peut ajouter, modifier ou consulter ces notes.',
        sharedNoteMessage: 'Conservez des notes sur cette discussion ici. Les employés d’Expensify et les autres membres du domaine team.expensify.com peuvent voir ces notes.',
        composerLabel: 'Notes',
        myNote: 'Ma note',
        error: {
            genericFailureMessage: 'Les notes privées n’ont pas pu être enregistrées',
        },
    },
    billingCurrency: {
        error: {
            securityCode: 'Veuillez saisir un code de sécurité valide',
        },
        securityCode: 'Code de sécurité',
        changeBillingCurrency: 'Modifier la devise de facturation',
        changePaymentCurrency: 'Modifier la devise de paiement',
        paymentCurrency: 'Devise de paiement',
        paymentCurrencyDescription: 'Sélectionnez une devise standardisée à laquelle toutes les dépenses personnelles doivent être converties',
        note: `Remarque : la modification de votre devise de paiement peut avoir une incidence sur le montant que vous payez pour Expensify. Consultez notre <a href="${CONST.PRICING}">page de tarification</a> pour tous les détails.`,
    },
    addDebitCardPage: {
        addADebitCard: 'Ajouter une carte de débit',
        nameOnCard: 'Nom sur la carte',
        debitCardNumber: 'Numéro de carte de débit',
        expiration: 'Date d’expiration',
        expirationDate: 'MMAA',
        cvv: 'Cryptogramme visuel (CVV)',
        billingAddress: 'Adresse de facturation',
        growlMessageOnSave: 'Votre carte de débit a été ajoutée avec succès',
        expensifyPassword: 'Mot de passe Expensify',
        error: {
            invalidName: 'Le nom sur la carte ne peut pas contenir < ou >',
            addressZipCode: 'Veuillez saisir un code postal valide',
            debitCardNumber: 'Veuillez saisir un numéro de carte de débit valide',
            expirationDate: 'Veuillez sélectionner une date d’expiration valide',
            securityCode: 'Veuillez saisir un code de sécurité valide',
            addressStreet: 'Veuillez saisir une adresse de facturation valide qui ne soit pas une boîte postale.',
            addressState: 'Veuillez sélectionner un État',
            addressCity: 'Veuillez saisir une ville',
            genericFailureMessage: 'Une erreur s’est produite lors de l’ajout de votre carte. Veuillez réessayer.',
            password: 'Veuillez saisir votre mot de passe Expensify',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: 'Ajouter une carte de paiement',
        nameOnCard: 'Nom sur la carte',
        paymentCardNumber: 'Numéro de carte',
        expiration: 'Date d’expiration',
        expirationDate: 'MM/AA',
        cvv: 'Cryptogramme visuel (CVV)',
        billingAddress: 'Adresse de facturation',
        growlMessageOnSave: 'Votre carte de paiement a été ajoutée avec succès',
        expensifyPassword: 'Mot de passe Expensify',
        error: {
            invalidName: 'Le nom sur la carte ne peut pas contenir < ou >',
            addressZipCode: 'Veuillez saisir un code postal valide',
            paymentCardNumber: 'Veuillez saisir un numéro de carte valide',
            expirationDate: 'Veuillez sélectionner une date d’expiration valide',
            securityCode: 'Veuillez saisir un code de sécurité valide',
            addressStreet: 'Veuillez saisir une adresse de facturation valide qui ne soit pas une boîte postale.',
            addressState: 'Veuillez sélectionner un État',
            addressCity: 'Veuillez saisir une ville',
            genericFailureMessage: 'Une erreur s’est produite lors de l’ajout de votre carte. Veuillez réessayer.',
            password: 'Veuillez saisir votre mot de passe Expensify',
        },
    },
    personalCard: {
        addPersonalCard: 'Ajouter une carte personnelle',
        addCompanyCard: "Ajouter une carte d'entreprise",
        lookingForCompanyCards: "Vous devez ajouter des cartes d'entreprise ?",
        lookingForCompanyCardsDescription: 'Connectez vos propres cartes auprès de plus de 10 000 banques dans le monde.',
        personalCardAdded: 'Carte personnelle ajoutée!',
        personalCardAddedDescription: 'Félicitations, nous allons commencer à importer les transactions de votre carte.',
        isPersonalCard: "S'agit-il d'une carte personnelle?",
        thisIsPersonalCard: "Il s'agit d'une carte personnelle",
        thisIsCompanyCard: "Il s'agit d'une carte d'entreprise",
        askAdmin: 'Demander à votre administrateur',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `Si oui, parfait ! Mais si c'est une carte d'<strong>entreprise</strong>, veuillez ${isAdmin ? "l'assigner depuis votre espace de travail." : "demander à votre administrateur de vous l'assigner depuis l'espace de travail."}`,
        bankConnectionError: 'Problème de connexion bancaire',
        bankConnectionDescription: "Veuillez réessayer d'ajouter vos cartes. Sinon, vous pouvez",
        connectWithPlaid: 'vous connecter via Plaid.',
        fixCard: 'Réparer la carte',
        brokenConnection: 'La connexion de votre carte est rompue.',
        conciergeBrokenConnection: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `La connexion de votre carte ${cardName} est rompue. <a href="${connectionLink}">Connectez-vous à votre banque</a> pour corriger la carte.`
                : `La connexion de votre carte ${cardName} est rompue. Connectez-vous à votre banque pour corriger la carte.`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Votre connexion ${cardName} est rompue depuis 30 jours. <a href="${connectionLink}">Connectez-vous à votre banque</a> pour la corriger ou <a href="${connectionLink}">supprimez la carte</a> si elle n’est plus utilisée. Vous ne perdrez aucune dépense soumise si vous la supprimez.`
                : `La connexion de votre ${cardName} est rompue depuis 30 jours. Connectez-vous à votre banque pour la réparer ou supprimez la carte si elle n’est plus utilisée. Vous ne perdrez aucune dépense soumise si vous la supprimez.`,
        addAdditionalCards: "Ajouter d'autres cartes",
        upgradeDescription: "Vous devez ajouter plus de cartes ? Créez un espace de travail pour ajouter des cartes personnelles ou assigner des cartes d'entreprise à toute l'équipe.",
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
            `<muted-text>Disponible dans le forfait Collect, à <strong>${formattedPrice}</strong> par membre et par mois.</muted-text>`,
        note: (subscriptionLink: string) =>
            `<muted-text>Créez un espace de travail pour accéder à cette fonctionnalité, ou <a href="${subscriptionLink}">en savoir plus</a> sur nos forfaits et tarifs.</muted-text>`,
        workspaceCreated: 'Espace de travail créé',
        newWorkspace: 'Vous avez créé un espace de travail !',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>Vous pouvez maintenant ajouter d'autres cartes. <a href="${subscriptionLink}">Voir votre abonnement</a> pour plus de détails.</centered-text>`,
    },
    walletPage: {
        balance: 'Solde',
        paymentMethodsTitle: 'Moyens de paiement',
        setDefaultConfirmation: 'Définir comme mode de paiement par défaut',
        setDefaultSuccess: 'Mode de paiement par défaut défini !',
        deleteAccount: 'Supprimer le compte',
        deleteConfirmation: 'Voulez-vous vraiment supprimer ce compte ?',
        editNickname: 'Modifier le pseudo',
        nickname: 'Pseudo',
        editNicknameInstruction: 'Donnez à ce compte bancaire un surnom qui le distingue des autres.',
        deleteCard: 'Supprimer la carte',
        deleteCardConfirmation:
            'Toutes les transactions de carte non soumises, y compris celles figurant sur les notes de frais ouvertes, seront supprimées. Êtes-vous sûr de vouloir supprimer cette carte ? Cette action est irréversible.',
        error: {
            notOwnerOfBankAccount: 'Une erreur s’est produite lors de la définition de ce compte bancaire comme mode de paiement par défaut',
            invalidBankAccount: 'Ce compte bancaire est temporairement suspendu',
            notOwnerOfFund: 'Une erreur s’est produite lors de la définition de cette carte comme moyen de paiement par défaut',
            setDefaultFailure: 'Un problème est survenu. Veuillez discuter avec Concierge pour obtenir une aide supplémentaire.',
        },
        addBankAccountFailure: 'Une erreur inattendue s’est produite lors de l’ajout de votre compte bancaire. Veuillez réessayer.',
        getPaidFaster: 'Soyez payé plus rapidement',
        addPaymentMethod: 'Ajoutez un moyen de paiement pour envoyer et recevoir des paiements directement dans l’application.',
        getPaidBackFaster: 'Soyez remboursé plus rapidement',
        secureAccessToYourMoney: 'Un accès sécurisé à votre argent',
        receiveMoney: 'Recevez de l’argent dans votre devise locale',
        expensifyWallet: 'Portefeuille Expensify (bêta)',
        sendAndReceiveMoney: 'Envoyez et recevez de l’argent avec vos amis. Comptes bancaires américains uniquement.',
        enableWallet: 'Activer le portefeuille',
        addBankAccountToSendAndReceive: 'Ajoutez un compte bancaire pour effectuer ou recevoir des paiements.',
        addDebitOrCreditCard: 'Ajouter une carte de débit ou de crédit',
        cardInactive: 'Inactif',
        assignedCards: 'Cartes',
        assignedCardsDescription: 'Les transactions des cartes assignées se synchronisent automatiquement.',
        addVirtualCardPersonalDetails: {
            subtitle: 'Veuillez saisir vos coordonnées pour commencer à utiliser votre carte',
            cta: 'Ajouter des détails',
        },
        expensifyCard: 'Carte Expensify',
        walletActivationPending: 'Nous examinons vos informations. Veuillez revenir vérifier dans quelques minutes !',
        walletActivationFailed: 'Malheureusement, votre portefeuille ne peut pas être activé pour le moment. Veuillez discuter avec Concierge pour obtenir une assistance supplémentaire.',
        addYourBankAccount: 'Ajoutez votre compte bancaire',
        addBankAccountBody: 'Connectons votre compte bancaire à Expensify afin qu’il soit plus facile que jamais d’envoyer et de recevoir des paiements directement dans l’application.',
        chooseYourBankAccount: 'Choisissez votre compte bancaire',
        chooseAccountBody: 'Assurez-vous de sélectionner le bon.',
        confirmYourBankAccount: 'Confirmez votre compte bancaire',
        personalBankAccounts: 'Comptes bancaires personnels',
        businessBankAccounts: 'Comptes bancaires professionnels',
        shareBankAccount: 'Partager le compte bancaire',
        bankAccountShared: 'Compte bancaire partagé',
        shareBankAccountTitle: 'Sélectionnez les administrateurs avec qui partager ce compte bancaire :',
        shareBankAccountSuccess: 'Compte bancaire partagé !',
        shareBankAccountSuccessDescription: 'Les administrateurs sélectionnés recevront un message de confirmation de la part de Concierge.',
        shareBankAccountFailure: 'Une erreur inattendue s’est produite lors du partage du compte bancaire. Veuillez réessayer.',
        shareBankAccountEmptyTitle: 'Aucun administrateur disponible',
        shareBankAccountEmptyDescription: 'Il n’y a aucun administrateur d’espace de travail avec qui vous pouvez partager ce compte bancaire.',
        shareBankAccountNoAdminsSelected: 'Veuillez sélectionner un administrateur avant de continuer',
        unshareBankAccount: 'Ne plus partager le compte bancaire',
        unshareBankAccountDescription:
            'Toutes les personnes ci-dessous ont accès à ce compte bancaire. Vous pouvez supprimer l’accès à tout moment. Nous finaliserons tout de même les paiements en cours.',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) => `${admin} perdra l’accès à ce compte bancaire professionnel. Nous terminerons tout de même les paiements en cours.`,
        reachOutForHelp: 'Elle est utilisée avec la Carte Expensify. <concierge-link>Contactez Concierge</concierge-link> si vous devez arrêter de la partager.',
        unshareErrorModalTitle: 'Impossible d’annuler le partage du compte bancaire',
        travelCVV: {
            title: 'Cryptogramme visuel de la carte de voyage (CVV)',
            subtitle: 'À utiliser lors de la réservation de voyages',
            description: 'Utilisez cette carte pour vos réservations Expensify Travel. Elle apparaîtra comme “Travel Card” lors du paiement.',
        },
        chaseAccountNumberDifferent: 'Pourquoi mon numéro de compte est-il différent ?',
        cardLastSynced: (relativeDate: string) => `Synchronisé le ${relativeDate}`,
        cardNeverSynced: 'Jamais synchronisé',
        cardStatus: {
            active: 'Actif',
            inactive: 'Inactif',
            fixConnection: 'Veuillez corriger cette connexion',
            fixConnectionIn: (companyCardsRoute: string) => `Veuillez corriger cette connexion dans <a href="${companyCardsRoute}">cartes d’entreprise</a>`,
            askAdminToFixConnection: 'Veuillez demander à un administrateur de corriger cette connexion',
            reconnectBank: 'Votre connexion bancaire doit être réauthentifiée',
            pending: 'En attente',
        },
        bankAccountStatus: {
            active: 'Actif',
            incomplete: 'Incomplet',
            pending: 'En attente',
            verifying: 'Vérification en cours',
            reviewingDocumentation: 'Nous examinons votre documentation',
            finishAddingBankAccount: 'Terminer l’ajout du compte bancaire',
            finish: 'Terminer',
            confirmTestTransactions: 'Veuillez confirmer les transactions de test',
            accountRequiresAttention: 'Ce compte nécessite une attention particulière',
            unlock: 'Déverrouiller',
            plaidBrokenReconnect: 'Corrigez votre connexion Plaid pour un plafond de Carte Expensify plus précis',
            plaidConnectForLimit: 'Connectez Plaid pour une limite de Carte Expensify plus précise',
            connect: 'Connecter',
        },
        linkPlaid: {
            title: 'Se connecter à Plaid',
            successHeading: 'Connexion réussie',
            successDescription: 'Merci de vous être connecté à Plaid !',
            failureHeading: 'Connexion infructueuse',
            failureDescription: '<muted-text>Veuillez réessayer ou <concierge-link>contactez Concierge</concierge-link>.</muted-text>',
            wrongAccountHeading: 'Mauvais compte bancaire',
            wrongAccountDescription: 'Veuillez sélectionner le compte bancaire correspondant dans Plaid.',
        },
        wiseOnboarding: {
            confirmationTitle: 'Vérifions que tout est correct',
            representative: {
                title: 'Nous avons besoin de quelques informations',
                description: 'Nous sommes tenus de recueillir ces informations pour traiter les paiements.',
                legalFirstName: 'Prénom légal',
                legalLastName: 'Nom de famille légal',
                ssn: 'Numéro de sécurité sociale ou ITIN',
                hasNoSSN: 'Je n’ai pas de numéro de sécurité sociale ni d’ITIN',
                hasSSN: 'Je possède un numéro de sécurité sociale ou un ITIN',
                idDocument: 'Vérification d’identité',
                idDocumentDescription: "Veuillez téléverser une pièce d'identité délivrée par le gouvernement. Vous pouvez ajouter jusqu'à 5 fichiers.",
            },
            business: {
                title: 'Saisissez les informations de votre entreprise',
                legalName: 'Raison sociale',
                companyRole: 'Votre rôle dans l’entreprise',
                companyRoleOwner: 'Propriétaire',
                companyRoleDirector: 'Directeur',
                companyRoleOther: 'Autre',
                industryCategories: 'Secteur d’activité',
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: 'Cultures agricoles',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: 'Culture du tabac, des épices et des plantes médicinales',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: 'Élevage et production animale',
                    FORESTRY_LOGGING: 'Sylviculture et exploitation forestière',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: 'Pêche commerciale et aquaculture',
                    EXTRACTION_OF_FOSSIL_FUELS: 'Extraction de combustibles fossiles',
                    EXTRACTION_OF_METALS_GOLD_SILVER: 'Extraction de métaux, dont l’or et l’argent',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: 'Exploitation de carrières de minéraux industriels et de construction',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: 'Extraction de pierres précieuses et de minéraux spécialisés',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: 'Fabrication de produits alimentaires et de plats préparés',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: 'Fabrication de boissons alcoolisées et de malt',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: 'Fabrication de boissons rafraîchissantes et d’eaux en bouteille',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: 'Fabrication de produits du tabac',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: 'Fabrication de textiles, de vêtements et de chaussures',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: 'Fabrication d’articles en fourrure et en cuir',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: 'Fabrication de bois et de produits en bois',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: 'Fabrication de papier et de produits en papier',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: 'Imprimerie et reproduction de supports',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: 'Fabrication de produits chimiques et de produits pétroliers raffinés',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: 'Fabrication de peintures, d’encres et de pigments',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: 'Fabrication de produits en plastique et en caoutchouc',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: 'Produits chimiques ménagers, cosmétiques et agricoles',
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: 'Fabrication de produits pharmaceutiques et de médicaments',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: 'Fabrication et transformation de produits en verre',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: 'Fabrication de produits en céramique et en argile',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: 'Fabrication de produits en ciment, en béton et en pierre',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: 'Production de fer, d’acier et de métaux non ferreux',
                    PRODUCTION_OF_PRECIOUS_METALS: 'Production de métaux précieux',
                    PROCESSING_OF_NUCLEAR_FUEL: 'Traitement du combustible nucléaire',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: 'Fonderie de métaux',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: 'Fabrication de structures métalliques',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: 'Fabrication de réservoirs métalliques, de chaudières et de générateurs de vapeur',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: 'Fabrication d’armes, de munitions et de véhicules militaires',
                    METAL_TREATMENT_PRECISION_MACHINING: 'Traitement des métaux et usinage de précision',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: 'Fabrication d’outils, de quincaillerie et d’emballages métalliques',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: 'Fabrication d’ordinateurs, d’électronique et d’instruments optiques',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: 'Fabrication de bijoux et de montres',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: 'Fabrication d’équipements électriques et d’appareils électroménagers',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: 'Machines d’usage général et équipements de force motrice',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: 'Machines industrielles d’usage spécifique',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: 'Fabrication de véhicules automobiles, de remorques et de véhicules légers',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: 'Fabrication d’équipements navals, ferroviaires et aérospatiaux',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: 'Fabrication de meubles, de matelas et d’ustensiles de nettoyage',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: 'Fabrication d’instruments de musique, d’articles de sport et de loisirs',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: 'Fabrication d’instruments et de fournitures médicaux et dentaires',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: 'Réparation et installation d’équipements industriels',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: 'Production et fourniture d’électricité',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: 'Production, distribution et commerce de gaz',
                    STEAM_AIR_CONDITIONING_SUPPLY: 'Fourniture de vapeur et de climatisation',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: 'Distribution d’eau, assainissement et gestion des déchets',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: 'Promotion immobilière et construction de bâtiments',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: 'Génie civil et construction d’infrastructures',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: 'Installations électriques, plomberie et autres installations du bâtiment',
                    BUILDING_COMPLETION_FINISHING_TRADES: 'Travaux de finition du bâtiment',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: 'Couverture, échafaudage et autres travaux de construction spécialisés',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: 'Vente, pièces détachées et réparation de véhicules',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: 'Commerce de gros de produits pharmaceutiques et de fournitures médicales',
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: 'Commerce de gros de montres et de bijoux',
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: 'Commerce de gros de combustibles et de produits chimiques industriels',
                    WHOLESALE_OF_METALS_METAL_ORES: 'Commerce de gros de métaux et de minerais métalliques',
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: 'Agents commerciaux et intermédiaires du commerce',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: 'Commerce de gros de produits frais et périssables',
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: 'Commerce de gros de produits agricoles, de semences et de fleurs',
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: 'Commerce de gros d’animaux vivants et de sous-produits animaux',
                    WHOLESALE_OF_TEXTILES_CLOTHING: 'Commerce de gros de textiles et de vêtements',
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: 'Commerce de gros de jus, de thé, de café et d’épices',
                    WHOLESALE_OF_ALCOHOL: 'Commerce de gros de boissons alcoolisées',
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: 'Commerce de gros d’aliments, de boissons et de tabac',
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: 'Commerce de gros d’électronique et d’articles ménagers',
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: 'Commerce de gros de machines industrielles et agricoles',
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: 'Commerce de gros de matériaux de construction et de plomberie',
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: 'Commerce de gros général et autres',
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: 'Épiceries, supermarchés et commerces alimentaires spécialisés',
                    ALCOHOL_TOBACCO_RETAIL: 'Commerce de détail d’alcool et de tabac',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: 'Commerce de détail de montres et de bijoux',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: 'Commerce de détail d’art, d’antiquités et d’articles spécialisés',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: 'Pharmacies et commerce de détail de santé et de beauté',
                    AUTOMOTIVE_FUEL_RETAIL: 'Stations-service et vente de carburant',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: 'Commerce de détail d’électronique',
                    RETAIL_OF_HOME_GARDEN_DIY: 'Commerce de détail de maison, de jardin et de bricolage',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: 'Commerce de détail de livres, d’articles de sport et de loisirs',
                    RETAIL_OF_CLOTHING_FOOTWEAR: 'Commerce de détail de vêtements et de chaussures',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: 'Commerce en ligne et vente directe aux consommateurs',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: 'Transports publics',
                    PRIVATE_AVIATION_CHARTER_SERVICES: 'Aviation privée et vols charter',
                    TAXIS_PRIVATE_HIRE_VEHICLES: 'Taxis et VTC',
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: 'Transport de marchandises et logistique',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: 'Transport spatial et lancement de satellites',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: 'Entreposage, manutention et services auxiliaires des transports',
                    POSTAL_COURIER_SERVICES: 'Services postaux et de messagerie',
                    HOTELS_SHORT_STAY_ACCOMMODATION: 'Hôtels et hébergements de courte durée',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: 'Restaurants, traiteurs et bars',
                    MEDIA_CONTENT_PUBLISHING: 'Médias et édition de contenus',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: 'Développement et édition de logiciels',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: 'Production de films, de radio, de télévision et de musique',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: 'Télécommunications',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'Conseil informatique et assistance technique',
                    DATA_HOSTING_WEB_PORTALS: 'Hébergement de données et portails web',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: 'Agences de presse et services d’information',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: 'Banque, crédit et intermédiation financière',
                    HOLDING_COMPANIES: 'Sociétés holding',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: 'Fonds d’investissement, courtage et gestion d’actifs',
                    INSURANCE_REINSURANCE: 'Assurance et réassurance',
                    PENSION_FUNDING_RETIREMENT_SERVICES: 'Fonds de pension et services de retraite',
                    REAL_ESTATE_OWNERSHIP_LETTING: 'Détention et location de biens immobiliers',
                    REAL_ESTATE_AGENCIES: 'Agences immobilières',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: 'Gestion immobilière',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: 'Services juridiques, comptables et de conseil',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: 'Architecture, ingénierie et conseil technique',
                    BUSINESS_STRATEGY_MANAGEMENT: 'Stratégie et gestion d’entreprise',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: 'Études de marché et relations publiques',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: 'Publicité, design et photographie',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: 'Recherche scientifique et développement',
                    TRANSLATION_INTERPRETATION_SERVICES: 'Traduction et interprétation',
                    VETERINARY_SERVICES: 'Services vétérinaires',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: 'Location de véhicules et d’équipements de transport',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: 'Concession de licences de propriété intellectuelle',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: 'Location d’équipements industriels, de chantier et de bureau',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: 'Location de biens de consommation et d’articles ménagers',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: 'Recrutement et travail temporaire',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: 'Sécurité et enquêtes privées',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: 'Processus métier et soutien administratif',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: 'Centres d’appels et recouvrement de créances',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: 'Conférences, expositions et salons professionnels',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: 'Agences de voyages et voyagistes',
                    FACILITIES_MANAGEMENT_CLEANING: 'Gestion des installations et nettoyage',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: 'Administration publique et défense',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: 'Justice, sécurité publique et sécurité sociale',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: 'Écoles, lycées et universités',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: 'Formation et soutien éducatif',
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: 'Hôpitaux et cabinets médicaux',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: 'Hébergement médicalisé et maisons de retraite',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: 'Action sociale, garde d’enfants et services communautaires',
                    GAMBLING_AND_BETTING_ACTIVITIES: 'Jeux d’argent et paris',
                    ARTISTIC_CREATION_VENUES: 'Arts et lieux artistiques',
                    PERFORMING_ARTS: 'Arts du spectacle',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: 'Musées, sites patrimoniaux et réserves naturelles',
                    THEME_PARKS_LEISURE_ATTRACTIONS: 'Parcs à thème et attractions',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: 'Équipes sportives professionnelles et athlètes',
                    SPORTS_FACILITIES_FITNESS_CENTRES: 'Installations sportives et salles de sport',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: 'Associations patronales, professionnelles et syndicales',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: 'Organisations religieuses',
                    POLITICAL_ORGANISATIONS_ADVOCACY: 'Organisations politiques et de défense d’intérêts',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: 'Réparation d’ordinateurs, d’électronique et de biens personnels',
                    FUNERAL_CARE_RELATED_ACTIVITIES: 'Services funéraires',
                    WELLBEING_PERSONAL_SERVICES: 'Bien-être et services personnels',
                    HAIRDRESSING_BEAUTY_TREATMENT: 'Salons de coiffure et instituts de beauté',
                    LAUNDRY_DRY_CLEANING_SERVICES: 'Blanchisserie et pressing',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: 'Réparation de montres, d’horloges et de bijoux',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: 'Ménages employant du personnel domestique',
                    RESIDENTS_PROPERTY_MANAGEMENT: 'Associations de résidents',
                    DIPLOMATIC_BODIES: 'Ambassades et organisations internationales',
                },
                description: 'Description de l’entreprise',
                descriptionHint: 'Décrivez brièvement ce que fait votre entreprise.',
            },
            sourceOfWealth: {
                label: 'D’où provient l’argent de votre entreprise ?',
                description: 'Notre partenaire de paiement doit vérifier toutes les origines du patrimoine. Sélectionnez toutes les réponses qui s’appliquent.',
                options: {
                    REVENUE: 'Chiffre d’affaires',
                    PERSONAL_FUNDING: 'Financement personnel',
                    BUSINESS_LOAN: 'Prêt professionnel',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Financement et investissements des actionnaires',
                    INVESTMENT_INCOME: 'Revenus de placements',
                    DONATIONS: 'Dons',
                    GRANTS: 'Subventions',
                    LEGAL: 'Règlement juridique',
                },
            },
            sourceOfFunds: {
                label: 'Quelles sources financent vos opérations quotidiennes ?',
                description: 'Notre partenaire de paiement doit savoir quelles sources financent vos opérations. Sélectionnez toutes les réponses qui s’appliquent.',
            },
            sourceOfWealthProof: {
                title: 'Justificatifs de l’origine du patrimoine',
                description: 'Téléversez les documents requis pour chaque origine indiquée ci-dessous.',
                hints: {
                    REVENUE: 'Importez une déclaration fiscale, des états financiers audités ou des relevés bancaires de l’entreprise.',
                    PERSONAL_FUNDING: 'Importez une déclaration fiscale personnelle, des relevés d’épargne ou bancaires, ou des fiches de paie.',
                    BUSINESS_LOAN: 'Importez un contrat de prêt et un relevé bancaire.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Importez un pacte d’actionnaires, un bulletin de souscription ou un certificat de cession d’actions, ainsi qu’un relevé bancaire.',
                    INVESTMENT_INCOME: 'Importez un relevé de placements personnels, un certificat de cession d’actions ou un contrat de vente d’actifs, ainsi qu’un relevé bancaire.',
                    DONATIONS: 'Importez un reçu de don, une confirmation écrite ou un contrat, ainsi qu’un relevé bancaire.',
                    GRANTS: 'Importez une lettre d’attribution de subvention, une confirmation écrite ou un contrat, ainsi qu’un relevé bancaire.',
                    LEGAL: 'Importez un contrat, une confirmation écrite ou un contrat de vente d’actifs.',
                },
                bankStatementHints: {
                    REVENUE: 'Doit montrer les revenus reçus.',
                    PERSONAL_FUNDING: 'Doit montrer les fonds que vous avez apportés.',
                    BUSINESS_LOAN: 'Doit montrer les fonds du prêt reçus.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Doit montrer les fonds d’investissement reçus.',
                    INVESTMENT_INCOME: 'Doit montrer les revenus de placement reçus.',
                    DONATIONS: 'Doit montrer le don reçu.',
                    GRANTS: 'Doit montrer les fonds de la subvention reçus.',
                    LEGAL: 'Doit montrer les fonds du règlement reçus.',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: 'Importer la déclaration fiscale',
                    AUDITED_FINANCIAL_STATEMENTS: 'Importer les états financiers audités',
                    BANK_STATEMENT: 'Importer le relevé bancaire',
                    E_COMMERCE_STATEMENTS: 'Importer les relevés e-commerce',
                    INVOICES: 'Importer les factures',
                    CONTRACTS: 'Importer les contrats',
                    PERSONAL_TAX_DECLARATION: 'Importer la déclaration fiscale personnelle',
                    SAVINGS_STATEMENT: 'Importer le relevé d’épargne',
                    PAYSLIP: 'Importer la fiche de paie',
                    PERSONAL_LOAN_AGREEMENT: 'Importer le contrat de prêt personnel',
                    PERSONAL_INVESTMENT: 'Importer le relevé de placements personnels',
                    ASSET_SALE_AGREEMENT: 'Importer le contrat de vente d’actifs',
                    LOAN_AGREEMENT: 'Importer le contrat de prêt',
                    EQUITY_AGREEMENT: 'Importer le pacte d’actionnaires',
                    SUBSCRIPTION_AGREEMENT: 'Importer le bulletin de souscription',
                    SHARE_SALE_CERTIFICATE: 'Importer le certificat de cession d’actions',
                    DONATION_RECEIPTS: 'Importer les reçus de dons',
                    WRITTEN_CONFIRMATION: 'Importer la confirmation écrite',
                    GRANT_APPROVAL_LETTER: 'Importer la lettre d’attribution de subvention',
                },
                documentTypes: {
                    TAX_DOCUMENTS: 'Déclaration fiscale',
                    AUDITED_FINANCIAL_STATEMENTS: 'États financiers audités',
                    BANK_STATEMENT: 'Relevé bancaire',
                    E_COMMERCE_STATEMENTS: 'Relevés e-commerce',
                    INVOICES: 'Factures',
                    CONTRACTS: 'Contrats',
                    PERSONAL_TAX_DECLARATION: 'Déclaration fiscale personnelle',
                    SAVINGS_STATEMENT: 'Relevé d’épargne',
                    PAYSLIP: 'Fiche de paie',
                    PERSONAL_LOAN_AGREEMENT: 'Contrat de prêt personnel',
                    PERSONAL_INVESTMENT: 'Relevé de placements personnels',
                    ASSET_SALE_AGREEMENT: 'Contrat de cession d’actifs',
                    LOAN_AGREEMENT: 'Contrat de prêt',
                    EQUITY_AGREEMENT: 'Accord de prise de participation',
                    SUBSCRIPTION_AGREEMENT: 'Contrat de souscription',
                    SHARE_SALE_CERTIFICATE: 'Certificat de cession d’actions',
                    DONATION_RECEIPTS: 'Reçus de dons',
                    WRITTEN_CONFIRMATION: 'Confirmation écrite',
                    GRANT_APPROVAL_LETTER: 'Lettre d’attribution de la subvention',
                },
            },
            terms: {
                title: 'Accepter les conditions',
                subtitle: 'Veuillez accepter les conditions ci-dessous.',
                certify: 'Je certifie que les informations fournies sont exactes et véridiques.',
                expensifyTerms: `J’accepte les <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">conditions générales</a> et la <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">politique de confidentialité</a> d’Expensify.`,
                expensifyTermsAccessibilityLabel: 'J’accepte les conditions générales et la politique de confidentialité d’Expensify.',
                wiseTerms: `En cliquant sur Confirmer, j’accepte les <a href="${CONST.WISE.TERMS_URL}">Conditions d’utilisation</a> de Wise, je consens à recevoir des documents électroniques comme indiqué dans la <a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">Politique de communications électroniques</a> de Wise, ainsi que sa <a href="${CONST.WISE.PRIVACY_URL}">Politique de confidentialité</a>.`,
                wiseTermsAccessibilityLabel:
                    'En cliquant sur Confirmer, j’accepte les Conditions d’utilisation de Wise, je consens à recevoir des documents électroniques comme indiqué dans la Politique de communications électroniques de Wise, ainsi que sa Politique de confidentialité.',
                error: 'Veuillez accepter toutes les conditions pour continuer.',
            },
            moreInfoNeeded: {
                headerTitle: 'Plus d’informations nécessaires',
                title: 'Vérifier des informations supplémentaires',
                subtitle: 'Notre partenaire de paiement a besoin de plus d’informations directement. Cela ne devrait prendre que quelques minutes.',
            },
            inReview: {
                title: "En cours d'examen",
                heading: 'Nous avons tout ce dont nous avons besoin.\nVous aurez de nos nouvelles !',
                description: 'La plupart des examens prennent un à deux jours. Nous vous enverrons un message avec une mise à jour.',
                chatWithConcierge: 'Discuter avec Concierge',
            },
            approved: {title: 'Compte approuvé', heading: 'Approuvé pour être payé dans le monde entier', description: "Payez les membres où qu'ils soient."},
            rejected: {title: 'Compte bancaire rejeté', heading: 'Notre partenaire a rejeté votre compte bancaire', description: "Discutez avec Concierge pour plus d'informations."},
        },
        wiseSetupRow: {
            inProgress: {message: 'Configuration des remboursements globaux en cours.'},
            inReview: {message: 'Configuration des remboursements globaux en cours d’examen.', action: 'Vérifier le statut'},
        },
        wiseGlobalReimbursementsIntro: {
            title: 'Configurer les remboursements globaux ?',
            subtitle: 'Payez des membres partout dans le monde dans leur devise locale.',
            getStarted: 'Commencer',
            headerTitle: 'Remboursements globaux',
            payingReportSubtitle: 'Les comptes bancaires de l’entreprise et de l’employé utilisent des devises différentes.',
            payingMultipleReportsSubtitle: 'Aucune de ces notes de frais n’a pu être payée, car les comptes bancaires de l’entreprise et de l’employé utilisent des devises différentes.',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `Payer avec x${lastFour}` : 'Payer avec un compte bancaire'),
            description: 'Ces notes de frais n’ont pas été payées avec le compte bancaire, car elles nécessitent des remboursements globaux. Commencez la procédure ci-dessous.',
        },
        wiseGlobalReimbursementsBanner: {title: 'Payer des personnes dans le monde entier', subtitle: 'Activez les remboursements globaux sur votre compte en USD.'},
        wiseMoreInfoNeeded: 'Informations supplémentaires requises pour activer les remboursements globaux',
        globalReimbursementsEnabled: 'Remboursements globaux activés',
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `Ajouter la carte à ${walletName}`,
        appleWallet: 'Apple Wallet',
        googleWallet: 'Google Wallet',
        digitalWallet: 'portefeuille numérique',
        digitalWalletCapitalized: 'Portefeuille numérique',
        approvalNeeded: ({walletName}: {walletName: string}) => `L’ajout de la carte ${walletName} nécessite votre approbation`,
        review: 'Examiner',
        confirmHeading: 'Confirmez votre demande',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) =>
            `Voulez-vous ajouter votre Carte Expensify (se terminant par ${lastFourDigits}) à votre ${walletName} ?`,
        deny: 'Refuser',
        confirm: 'Confirmer',
        verifyTitle: 'Vérifions qu’il s’agit bien de vous',
        enterSecurityCode: (contactMethod: string) =>
            `Veuillez saisir le code de sécurité envoyé à ${contactMethod} pour confirmer cette demande. Il devrait arriver d’ici une à deux minutes.`,
        successHeading: 'Succès !',
        successDescription: ({walletName}: {walletName: string}) => `Votre carte est maintenant active pour être utilisée dans votre ${walletName}.`,
        deniedHeading: 'Demande refusée',
        deniedDescription: ({walletName}: {walletName: string}) => `Votre carte n’a pas été ajoutée à votre ${walletName}.`,
    },
    cardPage: {
        expensifyCard: 'Carte Expensify',
        expensifyTravelCard: 'Carte Travel Expensify',
        availableSpend: 'Plafond restant',
        smartLimit: {
            name: 'Limite intelligente',
            title: (formattedLimit: string) =>
                `Vous pouvez dépenser jusqu'à ${formattedLimit} avec cette carte, et la limite sera réinitialisée au fur et à mesure que vos dépenses soumises seront approuvées.`,
        },
        fixedLimit: {
            name: 'Limite fixe',
            title: (formattedLimit: string) => `Vous pouvez dépenser jusqu’à ${formattedLimit} avec cette carte, après quoi elle sera désactivée.`,
        },
        monthlyLimit: {
            name: 'Plafond mensuel',
            title: (formattedLimit: string) =>
                `Vous pouvez dépenser jusqu’à ${formattedLimit} avec cette carte par mois. La limite sera réinitialisée le 1er jour de chaque mois calendaire.`,
        },
        virtualCardNumber: 'Numéro de carte virtuelle',
        travelCardCvv: 'Cryptogramme de sécurité de la carte de voyage',
        physicalCardNumber: 'Numéro de carte physique',
        physicalCardPin: 'Code PIN',
        getPhysicalCard: 'Obtenir une carte physique',
        reportFraud: 'Signaler une fraude à la carte virtuelle',
        reportTravelFraud: 'Signaler une fraude à la carte de voyage',
        reviewTransaction: 'Examiner la transaction',
        suspiciousBannerTitle: 'Transaction suspecte',
        suspiciousBannerDescription: 'Nous avons détecté des transactions suspectes sur votre carte. Touchez ci-dessous pour examiner.',
        cardLocked: 'Votre carte est temporairement bloquée pendant que notre équipe examine le compte de votre entreprise.',
        markTransactionsAsReimbursable: 'Marquer les transactions comme remboursables',
        markTransactionsDescription: 'Lorsqu’elle est activée, les transactions importées depuis cette carte sont marquées comme remboursables par défaut.',
        csvCardDescription: 'Import CSV',
        cardDetails: {
            cardNumber: 'Numéro de carte virtuelle',
            expiration: 'Expiration',
            cvv: 'Cryptogramme visuel (CVV)',
            address: 'Adresse',
            reveal: 'Afficher',
            revealDetails: 'Afficher les détails',
            revealCvv: 'Afficher le cryptogramme',
            copyCardNumber: 'Copier le numéro de carte',
            copyCvv: 'Copier le CVV',
            updateAddress: 'Mettre à jour l’adresse',
        },
        cardAddedToWallet: ({platform}: {platform: 'Google' | 'Apple'}) => `Ajouté au portefeuille ${platform}`,
        cardAddedToWalletPage: {
            title: 'Tout est prêt !',
            description: 'Votre carte a été ajoutée à Apple Wallet.',
            firstSupportingText: 'Apple Pay est un moyen plus simple de payer en magasin, dans les apps et en ligne avec votre iPhone, votre Apple Watch, votre iPad et votre Mac.',
            secondSupportingText: 'Utilisez Apple Pay partout où vous voyez\nces symboles.',
            applePayMark: 'Apple Pay',
            contactlessMark: 'Paiement sans contact',
            buttonText: 'Compris',
        },
        cardDetailsLoadingFailure: 'Une erreur s’est produite lors du chargement des détails de la carte. Veuillez vérifier votre connexion Internet et réessayer.',
        validateCardTitle: 'Vérifions que c’est bien vous',
        enterSecurityCode: (contactMethod: string) =>
            `Veuillez saisir le code de sécurité envoyé à ${contactMethod} pour afficher les détails de votre carte. Il devrait arriver d’ici une à deux minutes.`,
        unexpectedError: 'Une erreur s’est produite lors de la récupération des détails de votre carte Expensify. Veuillez réessayer.',
        cardFraudAlert: {
            confirmButtonText: 'Oui, je veux bien',
            reportFraudButtonText: "Non, ce n'était pas moi",
            clearedMessage: ({cardLastFour}: {cardLastFour: string}) =>
                `a effacé l’activité suspecte et réactivé la carte x${cardLastFour}. Tout est prêt pour continuer à déclarer des dépenses !`,
            deactivatedMessage: ({cardLastFour}: {cardLastFour: string}) => `a désactivé la carte se terminant par ${cardLastFour}`,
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
            }) => `a identifié une activité suspecte sur la carte se terminant par ${cardLastFour}. Reconnaissez-vous cette opération ?

${amount} pour ${merchant} - ${date}`,
        },
        setYourPin: 'Définir votre code PIN.',
        confirmYourPin: 'Confirmez votre code PIN.',
        changeYourPin: 'Saisissez un nouveau code PIN pour votre carte.',
        confirmYourChangedPin: 'Confirmez votre nouveau code PIN.',
        pinMustBeFourDigits: 'Le code PIN doit comporter exactement 4 chiffres.',
        invalidPin: 'Veuillez choisir un code PIN plus sécurisé.',
        pinMismatch: 'Les codes PIN ne correspondent pas. Veuillez réessayer.',
        revealPin: 'Afficher le code PIN',
        hidePin: 'Masquer le code PIN',
        pin: 'Code PIN',
        changePin: 'Modifier le code PIN',
        pinChanged: 'Code PIN modifié !',
        pinChangedHeader: 'Code PIN modifié',
        pinChangedDescription: 'Vous êtes maintenant prêt à utiliser votre code PIN.',
        changePinAtATM: 'Modifiez votre code PIN à n’importe quel distributeur automatique de billets',
        changePinAtATMDescription: 'Ceci est obligatoire dans votre région. <concierge-link>Contacter Concierge</concierge-link> si vous avez des questions.',
        freezeCard: 'Geler la carte',
        unfreeze: 'Dégeler',
        unfreezeCard: 'Dégeler la carte',
        askToUnfreeze: 'Demander le dégel',
        freezeDescription: 'Une carte gelée ne peut pas être utilisée pour des achats ni des transactions. Vous pouvez la dégeler à tout moment.',
        unfreezeDescription:
            'Dégeler cette carte permettra à nouveau les achats et les transactions. Continuez uniquement si vous êtes sûr(e) que la carte peut être utilisée en toute sécurité.',
        frozen: 'Gelée',
        youFroze: ({date}: {date: string}) => `Vous avez gelé cette carte le ${date}.`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person} a gelé cette carte le ${date}.`,
        frozenByAdminPrefix: ({date}: {date: string}) => `Cette carte a été gelée le ${date} par `,
        frozenByAdminNeedsUnfreezePrefix: 'Cette carte a été gelée par ',
        frozenByAdminNeedsUnfreezeSuffix: '. Veuillez contacter un administrateur pour la dégeler.',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `Cette carte a été gelée par ${person}. Veuillez contacter un administrateur pour la dégeler.`,
        spendRules: 'Règles de dépense',
        editSpendRules: 'Modifier les règles de dépenses',
        cardUnblocked: 'Carte débloquée !',
        cardUnblockedDescription: 'Il se peut que vous soyez invité à insérer votre carte dans le lecteur la prochaine fois que vous effectuerez un achat.',
        pinBlocked: 'Votre carte a été bloquée en raison de saisies de code PIN incorrectes.',
        unblock: 'Débloquer',
        unblockCard: 'Débloquer la carte',
    },
    workflowsPage: {
        workflowTitle: 'Dépense',
        workflowDescription: 'Configurez un flux de travail depuis le moment où la dépense a lieu, y compris l’approbation et le paiement.',
        submissionFrequency: 'Soumissions',
        submissionFrequencyDescription: 'Choisissez une planification personnalisée pour soumettre des dépenses.',
        submissionFrequencyDateOfMonth: 'Jour du mois',
        disableApprovalPromptDescription: 'La désactivation des approbations effacera tous les flux de travail d’approbation existants.',
        addApprovalsTitle: 'Approbations',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `dépenses de ${members}, et l'approbateur est ${approvers}`,
        addApprovalButton: 'Ajouter un workflow d’approbation',
        loadMoreWorkflows: ({count}: {count: number}) => `Charger ${count} de plus`,
        editWorkflowAction: 'Modifier',
        findWorkflow: 'Rechercher un flux de travail',
        addApprovalTip: 'Ce workflow par défaut s’applique à tous les membres, sauf si un workflow plus spécifique existe.',
        approver: 'Approbateur',
        addApprovalsDescription: 'Exiger une approbation supplémentaire avant d’autoriser un paiement.',
        makeOrTrackPaymentsTitle: 'Paiements',
        makeOrTrackPaymentsDescription: 'Ajoutez un payeur autorisé pour les paiements effectués dans Expensify ou suivez les paiements effectués ailleurs.',
        collectEmployeeBankDetails: 'Collecter les coordonnées bancaires',
        collectEmployeeBankDetailsDescription: 'Collectez les coordonnées bancaires des membres de l’espace de travail afin de pouvoir les rembourser en dehors d’Expensify.',
        disablePaymentsTitle: 'Désactiver les paiements ?',
        disablePaymentsPrompt: 'Cela supprimera tous vos paramètres de paiement.',
        businessBankAccountCountries: 'Pays des comptes bancaires professionnels',
        businessBankAccountCountriesDescription:
            'Les employés de ces pays fournissent des coordonnées de virement local. Tous les autres fournissent des coordonnées de virement international.',
        businessBankAccountCountriesError: 'La mise à jour de vos pays de remboursement a échoué. Veuillez réessayer.',
        customApprovalWorkflowEnabled:
            '<muted-text-label>Un workflow d’approbation personnalisé est activé sur cet espace de travail. Pour examiner ou modifier ce workflow, veuillez contacter votre <account-manager-link>chargé de compte</account-manager-link> ou <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            "<muted-text-label>Un flux d'approbation personnalisé est activé sur cet espace de travail. Pour examiner ou modifier ce flux, veuillez contacter <concierge-link>Concierge</concierge-link>.</muted-text-label>",
        editor: {
            submissionFrequency: 'Choisissez la durée pendant laquelle Expensify doit attendre avant de partager les dépenses sans erreur.',
        },
        frequencyDescription: 'Choisissez à quelle fréquence vous souhaitez que les dépenses soient soumises automatiquement, ou rendez l’envoi manuel',
        frequencies: {
            instant: 'Instantanément',
            weekly: 'Hebdomadaire',
            monthly: 'Mensuel',
            twiceAMonth: 'Deux fois par mois',
            byTrip: 'Par déplacement',
            manually: 'Manuellement',
            daily: 'Quotidien',
            lastDayOfMonth: 'Dernier jour du mois',
            lastBusinessDayOfMonth: 'Dernier jour ouvrable du mois',
            ordinals: {
                '1': 'Premier',
                '2': 'Deuxième',
                '3': 'Troisième',
                '4': 'Quatrième',
                '5': 'Cinquième',
                '6': 'Sixième',
                '7': 'Septième',
                '8': 'Huitième',
                '9': 'Neuvième',
                '10': 'Dixième',
            },
            lastMondayOfMonth: 'Lundi dernier',
            lastTuesdayOfMonth: 'Mardi dernier',
            lastWednesdayOfMonth: 'Mercredi dernier',
            lastThursdayOfMonth: 'Jeudi dernier',
            lastFridayOfMonth: 'Vendredi dernier',
            lastSaturdayOfMonth: 'Samedi dernier',
            lastSundayOfMonth: 'Dimanche dernier',
        },
        approverInMultipleWorkflows: 'Ce membre appartient déjà à un autre circuit d’approbation. Toute mise à jour effectuée ici sera également répercutée là-bas.',
        approverNotWorkspaceMember: 'Cet approbateur n’est plus membre de l’espace de travail. Choisissez un nouvel approbateur ou supprimez ce flux de travail.',
        defaultWorkflowApproverNotWorkspaceMember: 'Cet approbateur n’est plus membre de l’espace de travail. Choisissez un nouvel approbateur.',
        overLimitAmountBelowPreviousApprover: 'Saisissez un total de note de frais au moins égal à celui de l’approbateur précédent.',
        overLimitAmountAboveNextApprover: 'Saisissez un total de note de frais qui ne dépasse pas celui de l’approbateur suivant.',
        approverCircularReference: (name1: string, name2: string) =>
            `<strong>${name1}</strong> approuve déjà les notes de frais de <strong>${name2}</strong>. Veuillez choisir un autre approbateur pour éviter un circuit d'approbation circulaire.`,
        emptyContent: {
            title: 'Aucun membre à afficher',
            expensesFromSubtitle: 'Tous les membres de l’espace de travail appartiennent déjà à un circuit d’approbation existant.',
            approverSubtitle: 'Tous les approbateurs appartiennent à un workflow existant.',
            bulkApproverSubtitle: 'Aucun approbateur ne correspond aux critères pour les rapports sélectionnés.',
        },
        configureViaProvider: ({provider}: {provider: string}) => `Configurer via ${provider}.`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) =>
            `Les validations sont gérées par votre intégration ${provider}. Pour mettre à jour votre workflow de validation, accédez aux paramètres de connexion ${provider}.`,
        goToProviderSettings: ({provider}: {provider: string}) => `Aller aux paramètres ${provider}`,
        approverFromProvider: ({provider}: {provider: string}) => `de la part de ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `Si la note de frais dépasse ${amount}`,
        finalApprover: 'Approbateur final',
        approvalForkTooltip: 'Il y a un problème avec ce flux de travail. Cliquez pour afficher.',
        manager: 'Manager',
        submitFrequency: 'Fréquence de soumission',
        submitOn: 'Soumettre le',
        dayOfTheWeek: 'Jour de la semaine',
        dayOfTheMonth: 'Jour du mois',
        firstSubmission: 'Première soumission',
        secondSubmission: 'Deuxième soumission',
        submissionDatesOrderError: 'La première date de soumission doit être antérieure à la deuxième date de soumission',
        daysOfWeek: {monday: 'Lundi', tuesday: 'Mardi', wednesday: 'Mercredi', thursday: 'Jeudi', friday: 'Vendredi', saturday: 'Samedi', sunday: 'Dimanche'},
        frequencySummary: {
            weekly: {
                monday: 'Chaque semaine le lundi',
                tuesday: 'Toutes les semaines le mardi',
                wednesday: 'Chaque semaine le mercredi',
                thursday: 'Chaque semaine le jeudi',
                friday: 'Chaque semaine le vendredi',
                saturday: 'Chaque semaine le samedi',
                sunday: 'Chaque semaine le dimanche',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `Deux fois par mois, les ${firstDay} et ${secondDay}`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `Deux fois par mois le ${firstDay} et le dernier jour`,
            monthly: ({day}: {day: string}) => `Mensuellement le ${day}`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: 'Mensuellement le dernier jour',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: 'Mensuellement le dernier jour ouvrable',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'Mensuellement le dernier lundi',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'Mensuellement le dernier mardi',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'Mensuel le dernier mercredi',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'Mensuellement le dernier jeudi',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'Mensuellement le dernier vendredi',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'Mensuel le dernier samedi',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'Mensuellement le dernier dimanche',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Les dépenses sont soumises dès qu’elles sont créées',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Les notes de frais sont soumises après deux jours sans dépenses',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Les notes de frais restent en brouillon jusqu’à ce qu’un membre les soumette',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Les dépenses sont soumises immédiatement après leur création.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) =>
                `Les notes de frais sont soumises automatiquement chaque jour, en fonction du <a href="${timezoneLink}">fuseau horaire de l’espace de travail</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Les notes de frais sont soumises automatiquement chaque semaine, en fonction du <a href="${timezoneLink}">fuseau horaire de l’espace de travail</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Les notes de frais sont soumises automatiquement deux fois par mois, en fonction du <a href="${timezoneLink}">fuseau horaire de l’espace de travail</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Les notes de frais sont automatiquement soumises chaque mois, en fonction du <a href="${timezoneLink}">fuseau horaire de l'espace de travail</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Les notes de frais sont soumises après deux jours complets sans nouvelles dépenses.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: "Les notes de frais restent à l'état de brouillon jusqu'à ce qu'un membre les soumette.",
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: "La fréquence de soumission n'a pas pu être modifiée. Veuillez réessayer ou contacter l'assistance.",
    },
    workflowsCurrencyConversionFeesPage: {
        title: 'Frais de conversion de devise',
        subtitle:
            "Lors d'un remboursement dans une autre devise, des frais de conversion peuvent s'appliquer. Sélectionnez ci-dessous qui paiera les frais. Cela s'applique uniquement aux conversions transfrontalières.",
        companyPays: "L'entreprise paie",
        employeePays: "L'employé paie",
        errorMessage: "La préférence de frais de conversion de devise n'a pas pu être modifiée. Veuillez réessayer ou contacter l'assistance.",
    },
    workflowsCreateApprovalsPage: {
        title: 'Confirmer',
        header: 'Ajoutez d’autres approbateurs ou confirmez',
        additionalApprover: 'Approbateur supplémentaire',
        submitButton: 'Ajouter un workflow',
    },
    workflowsEditApprovalsPage: {
        title: 'Modifier le workflow d’approbation',
        deleteTitle: 'Supprimer le workflow d’approbation',
        deletePrompt: 'Voulez-vous vraiment supprimer ce workflow d’approbation ? Tous les membres suivront ensuite le workflow par défaut.',
    },
    workflowsExpensesFromPage: {
        title: 'Dépenses de',
        memberAlreadyInWorkflowTitle: 'Membre déjà dans un workflow',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName} fait déjà partie d’un workflow d’approbation qui soumet à ${approverName}. L’ajouter ici le déplacera vers ce workflow.`,
        moveEveryoneToThisWorkflowTitle: 'Déplacer tout le monde vers ce workflow',
        moveEveryoneToThisWorkflowPrompt:
            'Vous êtes sur le point de déplacer tout le monde vers ce nouveau workflow d’approbation. En l’enregistrant, vous supprimerez tous les autres workflows d’approbation. Cette action est irréversible.',
        header: 'Quand les membres suivants soumettent des dépenses :',
    },
    workflowsApproverPage: {
        genericErrorMessage: 'L’approbateur n’a pas pu être modifié. Veuillez réessayer ou contacter l’assistance.',
        title: 'Définir l’approbateur',
        setFirstApprover: 'Définir le premier approbateur',
        addApprover: 'Ajouter un approbateur',
        description: 'Cette personne approuvera les dépenses.',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `Quand l’approbation de ${approverName} est-elle nécessaire ?`,
        always: 'Toujours',
        overSetAmount: 'Uniquement pour les notes de frais au-delà d’un montant défini',
        reportTotal: 'Total de la note de frais',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} approuve uniquement les notes de frais de plus de ${amount}.`,
        removeApprover: 'Supprimer l’approbateur',
        next: 'Suivant',
        enterAmountError: 'Veuillez saisir un montant valide',
    },
    workflowsApprovalForkPage: {
        title: 'Bifurcation d’approbation',
        description: () => ({
            one: 'Ce flux de travail a hérité d’une bifurcation dans le flux d’approbation provenant d’Expensify Classic, qui diffère du flux configuré.',
            other: 'Ce flux de travail a hérité de bifurcations dans le flux d’approbation provenant d’Expensify Classic qui diffèrent du flux de travail configuré.',
        }),
        forkNumber: ({number}: {number: number}) => `Bifurcation ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> approuve les notes de frais dans ce workflow.`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) =>
            `<strong>${approver}</strong> approuve les notes de frais supérieures à ${amount} dans ce flux de travail.`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> approuve les notes de frais de <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> approuve les notes de frais de <strong>${sender}</strong>.`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> approuve définitivement les notes de frais ${range}.` : `<strong>${approver}</strong> approuve définitivement les notes de frais.`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> approuve définitivement les notes de frais de <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> approuve définitivement les notes de frais de <strong>${sender}</strong>.`,
        underAmount: ({amount}: {amount: string}) => `inférieures à ${amount}`,
        overAmount: ({amount}: {amount: string}) => `supérieures à ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `entre ${lowerAmount} et ${upperAmount}`,
        removeFork: 'Supprimer la bifurcation',
        removeForks: 'Supprimer les bifurcations',
    },
    workflowsPayerPage: {
        title: 'Payeur autorisé',
        genericErrorMessage: 'Le payeur autorisé n’a pas pu être modifié. Veuillez réessayer.',
        admins: 'Administrateurs',
        payer: 'Payer',
        paymentAccount: 'Compte de paiement',
        shareBankAccount: {
            shareTitle: "Partager l'accès au compte bancaire?",
            shareDescription: ({admin}: {admin: string}) => `Vous devrez partager l'accès au compte bancaire avec ${admin} pour qu'il/elle soit le payeur.`,
            validationTitle: 'Compte bancaire en attente de validation',
            validationDescription: ({admin}: {admin: string}) =>
                `Vous devez <a href="#">valider ce compte bancaire</a>. Une fois cette opération effectuée, vous pourrez partager l'accès au compte bancaire avec ${admin} pour en faire le payeur.`,
            errorTitle: 'Impossible de modifier le payeur',
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} n'a pas accès à ce compte bancaire, vous ne pouvez donc pas le désigner comme payeur. <a href="#">Discutez avec ${owner}</a> si le compte bancaire doit être partagé.`,
        },
    },
    reportFraudPage: {
        title: 'Signaler une fraude à la carte virtuelle',
        description:
            'Si les informations de votre carte virtuelle ont été volées ou compromises, nous désactiverons définitivement votre carte existante et vous fournirons une nouvelle carte virtuelle avec un nouveau numéro.',
        deactivateCard: 'Désactiver la carte',
        reportVirtualCardFraud: 'Signaler une fraude à la carte virtuelle',
    },
    reportFraudConfirmationPage: {
        title: 'Fraude à la carte signalée',
        description: 'Nous avons définitivement désactivé votre carte actuelle. Lorsque vous retournerez consulter les détails de votre carte, une nouvelle carte virtuelle sera disponible.',
        descriptionCardNotReplaced: 'Votre carte a été désactivée définitivement. Veuillez contacter un administrateur pour émettre une nouvelle carte.',
        buttonText: 'Compris, merci !',
    },
    activateCardPage: {
        activateCard: 'Activer la carte',
        pleaseEnterLastFour: 'Veuillez saisir les quatre derniers chiffres de votre carte.',
        activatePhysicalCard: 'Activer la carte physique',
        error: {
            thatDidNotMatch: 'Cela ne correspond pas aux 4 derniers chiffres de votre carte. Veuillez réessayer.',
        },
    },
    getPhysicalCard: {
        header: 'Obtenir une carte physique',
        nameMessage: 'Saisissez votre prénom et votre nom, car ils apparaîtront sur votre carte.',
        legalName: 'Nom légal',
        legalFirstName: 'Prénom légal',
        legalLastName: 'Nom de famille légal',
        phoneMessage: 'Saisissez votre numéro de téléphone.',
        phoneNumber: 'Numéro de téléphone',
        address: 'Adresse',
        addressMessage: 'Saisissez votre adresse de livraison.',
        streetAddress: 'Adresse postale',
        city: 'Ville',
        state: 'État',
        zipPostcode: 'Code postal',
        country: 'Pays',
        confirmMessage: 'Veuillez confirmer vos informations ci-dessous.',
        estimatedDeliveryMessage: 'Votre carte physique arrivera dans 2 à 3 jours ouvrés.',
        next: 'Suivant',
        getPhysicalCard: 'Obtenir une carte physique',
        shipCard: 'Expédier la carte',
    },
    transferAmountPage: {
        transfer: (amount: string) => `Virement${amount ? ` ${amount}` : ''}`,
        instant: 'Instantané (carte de débit)',
        instantSummary: (rate: string, minAmount: string) => `Frais de ${rate} % (${minAmount} minimum)`,
        ach: '1 à 3 jours ouvrables (compte bancaire)',
        achSummary: 'Aucun frais',
        whichAccount: 'Quel compte ?',
        fee: 'Frais',
        transferSuccess: 'Virement réussi !',
        transferDetailBankAccount: 'Votre argent devrait arriver dans un délai de 1 à 3 jours ouvrables.',
        transferDetailDebitCard: 'Votre argent devrait arriver immédiatement.',
        failedTransfer: 'Votre solde n’est pas entièrement réglé. Veuillez effectuer un virement vers un compte bancaire.',
        notHereSubTitle: 'Veuillez transférer votre solde depuis la page du portefeuille',
        goToWallet: 'Aller au portefeuille',
    },
    chooseTransferAccountPage: {
        chooseAccount: 'Choisir un compte',
    },
    paymentMethodList: {
        addPaymentMethod: 'Ajouter un moyen de paiement',
        addNewDebitCard: 'Ajouter une nouvelle carte de débit',
        addNewBankAccount: 'Ajouter un nouveau compte bancaire',
        accountLastFour: 'Se terminant par',
        cardLastFour: 'Carte se terminant par',
        addFirstPaymentMethod: 'Ajoutez un moyen de paiement pour envoyer et recevoir des paiements directement dans l’application.',
        defaultPaymentMethod: 'Par défaut',
    },
    agentsPage: {
        title: 'Agents',
        subtitle: `<muted-text>Les agents gèrent vos workflows pour vous, afin que vous gagniez des heures dans votre journée. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">En savoir plus</a>.</muted-text>`,
        findAgent: 'Trouver un agent',
        deleteAgentsTitle: () => ({
            one: 'Supprimer l’agent',
            other: 'Supprimer les agents',
        }),
        deleteAgentsMessage: () => ({
            one: 'Voulez-vous vraiment supprimer cet agent ? Cette action est irréversible.',
            other: 'Voulez-vous vraiment supprimer ces agents ? Cette action est irréversible.',
        }),
        newAgent: 'Nouvel agent',
        emptyAgents: {
            title: 'Aucun agent créé',
            subtitle: `<muted-text><centered-text>Arrêtez de tout faire manuellement. Donnez plutôt des instructions à un agent et gagnez beaucoup de temps. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">En savoir plus</a>.</centered-text></muted-text>`,
        },
        error: {
            genericAdd: "Un problème est survenu lors de l'ajout de cet agent",
            genericUpdate: 'Un problème est survenu lors de la mise à jour de cet agent',
            updateName: 'Un problème est survenu lors de la mise à jour du nom de cet agent',
            updatePrompt: 'Un problème est survenu lors de la mise à jour des instructions de cet agent',
            updateAvatar: "Un problème est survenu lors de la mise à jour de l'avatar de cet agent",
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} a mis à jour les instructions de cet agent.\nInstructions précédentes :\n${previousPrompt}\nNouvelles instructions :\n${newPrompt}`,
    newAgentPage: {
        title: 'Nouvel agent',
        buildCustomAgent: 'Créer un agent personnalisé',
        orStartWithTemplate: 'Ou commencez avec un modèle :',
        role: 'Agent',
        emptyTemplatesTitle: 'Aucun modèle pour le moment',
        emptyTemplatesSubtitle: 'Créez un agent personnalisé pour commencer.',
    },
    addAgentPage: {
        title: 'Créer un agent personnalisé',
        agentName: 'Nom de l’agent',
        instructions: 'Rédiger des instructions personnalisées',
        createAgent: 'Créer un agent',
        editAvatar: "Changer d'avatar",
        defaultAgentName: (displayName: string) => `Agent de ${displayName}`,
        defaultPrompt:
            'Catégoriser toutes les dépenses dans des cafés en Repas.\n\nPour chaque trajet en VTC, définir la description sur « Déplacement client ».\n\nTaguer tout ce que j’achète au magasin d’électronique en Équipement.\n\nSignaler toute dépense sans reçu afin que je puisse en ajouter un avant de soumettre.',
        copilotNote: 'Cet agent sera ajouté comme copilote avec un accès complet à votre compte, afin de pouvoir agir en votre nom.',
    },
    editAgentPage: {
        title: 'Modifier l’agent',
        agentName: 'Nom de l’agent',
        instructions: 'Écrire des instructions personnalisées',
        chatWithAgent: 'Discuter avec l’agent',
        viewAgentHistory: 'Voir l’historique de l’agent',
        copilotIntoAccount: 'Copilote dans le compte',
        deleteAgent: 'Supprimer l’agent',
        deleteAgentTitle: 'Supprimer l’agent ?',
        deleteAgentMessage: 'Voulez-vous vraiment supprimer cet agent ? Cette action est irréversible.',
    },
    editAgentAvatarPage: {title: 'Modifier l’avatar'},
    editAgentNamePage: {title: 'Nom de l’agent'},
    editAgentPromptPage: {title: 'Écrire des instructions personnalisées', error: {emptyPrompt: 'Veuillez saisir des instructions pour votre agent.'}},
    expenseRulesPage: {
        title: 'Règles de dépenses',
        findRule: 'Rechercher une règle',
        emptyRules: {title: 'Aucune règle pour le moment', subtitle: 'Ajoutez une règle pour automatiser la création de notes de frais.'},
        changes: {
            billableUpdate: (value: boolean) => `Mettre à jour la dépense ${value ? 'facturable' : 'non refacturable'}`,
            categoryUpdate: (value: string) => `Mettre à jour la catégorie sur « ${value} »`,
            commentUpdate: (value: string) => `Mettre à jour la description en « ${value} »`,
            merchantUpdate: (value: string) => `Mettre à jour le commerçant sur « ${value} »`,
            reimbursableUpdate: (value: boolean) => `Mettre à jour la dépense ${value ? 'remboursable' : 'non remboursable'}`,
            tagUpdate: (value: string) => `Mettre à jour le tag sur « ${value} »`,
            taxUpdate: (value: string) => `Mettre à jour le taux de taxe sur « ${value} »`,
            billable: (value: boolean) => `dépense ${value ? 'facturable' : 'non refacturable'}`,
            category: (value: string) => `catégorie sur « ${value} »`,
            comment: (value: string) => `description en « ${value} »`,
            merchant: (value: string) => `commerçant à « ${value} »`,
            reimbursable: (value: boolean) => `dépense ${value ? 'remboursable' : 'non remboursable'}`,
            tag: (value: string) => `taguer vers « ${value} »`,
            tax: (value: string) => `taux d’imposition à « ${value} »`,
            report: (value: string) => `ajouter à une note de frais nommée « ${value} »`,
        },
        newRule: 'Nouvelle règle',
        addRule: {
            title: 'Ajouter une règle',
            expenseContains: 'Si la dépense contient :',
            applyUpdates: 'Appliquez ensuite ces mises à jour :',
            merchantHint: 'Tapez . pour créer une règle qui s’applique à tous les marchands',
            addToReport: 'Ajouter à une note de frais nommée',
            createReport: 'Créer une note de frais si nécessaire',
            applyToExistingExpenses: 'Appliquer aux dépenses non soumises existantes',
            confirmError: 'Saisissez un commerçant et appliquez au moins une mise à jour',
            confirmErrorMerchant: 'Veuillez saisir le commerçant',
            confirmErrorUpdate: 'Veuillez appliquer au moins une mise à jour',
            saveRule: 'Enregistrer la règle',
        },
        editRule: {
            title: 'Modifier la règle',
        },
        deleteRule: {
            deleteSingle: 'Supprimer la règle',
            deleteMultiple: 'Supprimer les règles',
            deleteSinglePrompt: 'Voulez-vous vraiment supprimer cette règle ?',
            deleteMultiplePrompt: 'Voulez-vous vraiment supprimer ces règles ?',
        },
        subtitle: 'Ces règles s’appliqueront à vos dépenses.',
    },
    preferencesPage: {
        appSection: {
            title: 'Préférences de l’application',
        },
        distanceSection: {title: 'Préférences de distance'},
        testSection: {
            title: 'Préférences de test',
            subtitle: 'Paramètres pour aider à déboguer et tester l’application sur l’environnement de staging.',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: 'Recevoir des mises à jour de fonctionnalités pertinentes et des actualités Expensify',
        muteAllSounds: 'Couper tous les sons d’Expensify',
    },
    priorityModePage: {
        priorityMode: 'Mode priorité',
        explainerText: 'Choisissez de #vous concentrer uniquement sur les discussions non lues et épinglées, ou d’afficher tout avec les discussions les plus récentes et épinglées en haut.',
        priorityModes: {
            default: {
                label: 'Le plus récent',
                description: 'Afficher toutes les discussions triées par les plus récentes',
            },
            gsd: {
                label: '#focus',
                description: 'Afficher uniquement les non lus triés par ordre alphabétique',
            },
        },
    },
    focusModeUpdateModal: {
        title: 'Bienvenue dans le mode #focus !',
        prompt: (priorityModePageUrl: string) =>
            `Gardez le contrôle en n’affichant que les discussions non lues ou celles qui nécessitent votre attention. Ne vous inquiétez pas, vous pouvez modifier ce réglage à tout moment dans les <a href="${priorityModePageUrl}">paramètres</a>.`,
    },
    inboxTabs: {
        all: 'Tout',
        todo: 'Tâches',
        unread: 'Non lu',
        markAllAsRead: 'Tout marquer comme lu',
        markAllAsReadConfirmationPrompt: 'Voulez-vous vraiment marquer toutes les discussions comme lues ?',
        markAllTodosAsReadConfirmationPrompt: 'Voulez-vous vraiment marquer comme lues toutes les discussions à traiter ?',
    },
    reportDetailsPage: {
        inWorkspace: (policyName: string) => `dans ${policyName}`,
        generatingPDF: 'Générer le PDF',
        waitForPDF: 'Veuillez patienter pendant que nous générons le PDF.',
        errorPDF: 'Une erreur s’est produite lors de la tentative de génération de votre PDF',
        successPDF: 'Votre PDF a été généré ! S’il ne s’est pas téléchargé automatiquement, utilisez le bouton ci-dessous.',
        goToRoom: 'Aller à la salle',
    },
    reportDescriptionPage: {
        roomDescription: 'Description de la salle',
        roomDescriptionOptional: 'Description de la salle (facultatif)',
        explainerText: 'Définir une description personnalisée pour la salle.',
    },
    groupChat: {
        lastMemberTitle: 'Attention !',
        lastMemberWarning: 'Comme vous êtes la dernière personne ici, partir rendra cette discussion inaccessible à tous les membres. Êtes-vous sûr de vouloir partir ?',
        defaultReportName: (displayName: string) => `Discussion de groupe de ${displayName}`,
    },
    languagePage: {
        language: 'Langue',
        aiGenerated: 'Les traductions pour cette langue sont générées automatiquement et peuvent contenir des erreurs.',
    },
    themePage: {
        theme: 'Thème',
        themes: {
            dark: {
                label: 'Sombre',
            },
            light: {
                label: 'Clair',
            },
            system: {
                label: 'Utiliser les paramètres de l’appareil',
            },
        },
        highContrastMode: 'Mode contraste élevé',
        enableHighContrast: 'Activer le contraste élevé',
        disableHighContrast: 'Désactiver le contraste élevé',
        chooseThemeBelowOrSync: 'Choisissez un thème ci-dessous ou synchronisez avec les réglages de votre appareil.',
    },
    termsOfUse: {
        terms: `<muted-text-xs>En vous connectant, vous acceptez les <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Conditions d'utilisation</a> et la <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Politique de confidentialité</a>.</muted-text-xs>`,
        license: `Les services de transfert d’argent sont fournis par ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} (ID NMLS :2017010) conformément à ses <a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">licences</a>.`,
    },
    validateCodeForm: {
        securityCodeNotReceived: 'Vous n’avez pas reçu de code de sécurité ?',
        avoidScamsMessage:
            '<strong>Évitez les arnaques. Ne partagez votre code avec personne.</strong> Notre équipe ne vous appellera, ne vous enverra jamais de SMS ni d’e-mail pour demander ce code.',
        enterAuthenticatorCode: 'Veuillez saisir votre code d’authentification',
        enterRecoveryCode: 'Veuillez saisir votre code de récupération',
        requiredWhen2FAEnabled: 'Obligatoire lorsque l’authentification à deux facteurs est activée',
        requestNewCode: ({timeRemaining}: {timeRemaining: string}) => `Demander un nouveau code dans <a>${timeRemaining}</a>`,
        requestNewCodeAfterErrorOccurred: 'Demander un nouveau code',
        timeRemainingAnnouncement: ({count}) => ({
            one: `Temps restant : ${count} seconde`,
            other: `Temps restant : ${count} secondes`,
        }),
        timeExpiredAnnouncement: 'Le temps est écoulé',
        error: {
            pleaseFillSecurityCode: 'Veuillez saisir votre code de sécurité',
            tooManyAttempts: 'Trop de tentatives. Veuillez réessayer plus tard.',
            incorrectSecurityCode: 'Code de sécurité incorrect ou non valide. Veuillez réessayer ou demander un nouveau code.',
            pleaseFillTwoFactorAuth: 'Veuillez saisir votre code d’authentification à deux facteurs',
        },
    },
    passwordForm: {
        pleaseFillOutAllFields: 'Veuillez remplir tous les champs',
        pleaseFillPassword: 'Veuillez saisir votre mot de passe',
        pleaseFillTwoFactorAuth: 'Veuillez saisir votre code à deux facteurs',
        enterYourTwoFactorAuthenticationCodeToContinue: 'Saisissez votre code d’authentification à deux facteurs pour continuer',
        forgot: 'Mot de passe oublié ?',
        requiredWhen2FAEnabled: 'Obligatoire lorsque l’authentification à deux facteurs est activée',
        error: {
            incorrectPassword: 'Mot de passe incorrect. Veuillez réessayer.',
            incorrectLoginOrPassword: 'Identifiant ou mot de passe incorrect. Veuillez réessayer.',
            incorrect2fa: 'Code d’authentification à deux facteurs incorrect. Veuillez réessayer.',
            twoFactorAuthenticationEnabled: 'L’authentification à deux facteurs (2FA) est activée sur ce compte. Veuillez vous connecter avec votre e-mail ou votre numéro de téléphone.',
            invalidLoginOrPassword: 'Identifiant ou mot de passe invalide. Veuillez réessayer ou réinitialiser votre mot de passe.',
            unableToResetPassword:
                'Nous n’avons pas pu modifier votre mot de passe. Cela est probablement dû à un lien de réinitialisation de mot de passe expiré dans un ancien e-mail de réinitialisation. Nous vous avons envoyé un nouveau lien afin que vous puissiez réessayer. Vérifiez votre boîte de réception et votre dossier de courrier indésirable ; il devrait arriver d’ici quelques minutes.',
            noAccess: 'Vous n’avez pas accès à cette application. Veuillez ajouter votre nom d’utilisateur GitHub pour obtenir l’accès.',
            accountLocked: 'Votre compte a été verrouillé après trop de tentatives infructueuses. Veuillez réessayer dans 1 heure.',
            fallback: 'Un problème est survenu. Veuillez réessayer plus tard.',
        },
    },
    loginForm: {
        phoneOrEmail: 'Téléphone ou e-mail',
        error: {
            agentSignInBlocked:
                'Les comptes d’agent ne permettent pas de se connecter directement. Pour utiliser un agent, connectez-vous avec votre propre compte et accédez-y via Copilot.',
            invalidFormatEmailLogin: 'L’adresse e-mail saisie est invalide. Veuillez corriger le format et réessayer.',
        },
        cannotGetAccountDetails: 'Impossible de récupérer les détails du compte. Veuillez patienter quelques minutes, puis réessayer.',
        loginForm: 'Formulaire de connexion',
        notYou: (user: string) => `Pas ${user} ?`,
    },
    onboarding: {
        welcome: 'Bienvenue !',
        welcomeSignOffTitleManageTeam:
            'Une fois que vous aurez terminé les tâches ci-dessus, nous pourrons explorer davantage de fonctionnalités, comme les workflows d’approbation et les règles !',
        welcomeSignOffTitle: 'Ravi de faire votre connaissance !',
        getStarted: 'Commencer',
        whatsYourName: 'Comment vous appelez-vous ?',
        peopleYouMayKnow: 'Vérifier si votre équipe est sur Expensify',
        workspaceYouMayJoin: (domain: string, email: string) =>
            `Saisissez le code envoyé à ${email} pour vérifier si quelqu’un de ${domain} a un espace de travail que vous pouvez rejoindre.`,
        joinAWorkspace: 'Rejoindre un espace de travail',
        listOfWorkspaces: 'Voici la liste des espaces de travail auxquels vous pouvez rejoindre.',
        skipForNow: 'Passer pour le moment',
        workspaceMemberList: ({count, policyOwner}: {count: number; policyOwner: string}) => ({
            one: `${count} membre • ${policyOwner}`,
            other: `${count} membres • ${policyOwner}`,
        }),
        whereYouWork: 'Où travaillez-vous ?',
        errorSelection: 'Sélectionnez une option pour continuer',
        purpose: {
            title: 'Que voulez-vous faire aujourd’hui ?',
            errorContinue: 'Appuyez sur Continuer pour terminer la configuration',
            errorBackButton: "Veuillez terminer les questions de configuration pour commencer à utiliser l'application",
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: 'Rejoindre l’espace de travail de mon entreprise',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: 'Soumettre des dépenses à mon employeur',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: 'Gérer les dépenses de mon équipe',
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: 'Suivre les dépenses de mon entreprise',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: 'Organiser mes dépenses personnelles',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: 'Autre chose',
        },
        personalTrackGoal: {
            title: 'Que souhaitez-vous suivre ?',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: 'Coûts pour un bien locatif',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: 'Dépenses ménagères',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: 'Dépenses de projet annexe',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: 'Autre chose',
            somethingElsePlaceholder: 'Qu’est-ce que vous suivez ?',
        },
        employees: {
            title: 'Combien d’employés avez-vous ?',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1 à 4 employés',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5 à 9 employés',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10 à 50 employés',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51 à 100 employés',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: '101 à 1 000 employés',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: 'Plus de 1 000 employés',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5 à 10 employés',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1 à 10 employés',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11 à 50 employés',
        },
        accounting: {
            title: 'Utilisez-vous un logiciel de comptabilité ?',
            otherAccountingSoftware: 'Nom du logiciel',
        },
        interestedFeatures: {
            title: 'Sélectionnez les fonctionnalités souhaitées',
            featuresAlreadyEnabled: 'Votre espace de travail a déjà les éléments suivants activés :',
            featureYouMayBeInterestedIn: 'Activez des fonctionnalités supplémentaires qui pourraient vous intéresser :',
        },
        error: {
            requiredFirstName: 'Veuillez saisir votre prénom pour continuer',
        },
        workEmail: {
            title: 'Quelle est votre adresse e-mail professionnelle ?',
            subtitle: 'Expensify fonctionne au mieux lorsque vous connectez votre adresse e-mail professionnelle.',
            explanationModal: {
                descriptionOne: 'Transférer à receipts@expensify.com pour numérisation',
                descriptionTwo: 'Rejoignez vos collègues qui utilisent déjà Expensify',
                descriptionThree: 'Profitez d’une expérience plus personnalisée',
            },
            addWorkEmail: 'Ajouter une adresse e-mail professionnelle',
        },
        workEmailValidation: {
            title: 'Vérifiez votre adresse e-mail professionnelle',
            securityCodeSent: (workEmail: string | undefined) => `Veuillez saisir le code de sécurité envoyé à ${workEmail}. Il devrait arriver d’ici une à deux minutes.`,
        },
        workEmailValidationError: {
            publicEmail: 'Veuillez saisir une adresse e-mail professionnelle valide provenant d’un domaine privé, par ex. mitch@company.com',
            sameAsSignupEmail: 'Veuillez saisir une adresse e-mail différente de celle avec laquelle vous vous êtes inscrit',
            offline: 'Nous n’avons pas pu ajouter votre adresse e-mail professionnelle, car vous semblez être hors ligne',
        },
        mergeBlockScreen: {
            title: 'Impossible d’ajouter l’adresse e-mail professionnelle',
            subtitle: (workEmail: string | undefined) =>
                `Nous n’avons pas pu ajouter ${workEmail}. Veuillez réessayer plus tard dans les Paramètres ou discuter avec Concierge pour obtenir de l’aide.`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) =>
                `Nous n’avons pas pu ajouter ${workEmail}. Pour fusionner ces comptes, veuillez vous connecter en tant que ${workEmail} puis aller dans Compte > Sécurité > Fusionner les comptes pour terminer le processus.`,
            workAccountClosedSubtitle:
                'Le compte professionnel associé à cet e-mail est fermé. Veuillez contacter l’administrateur de votre entreprise pour le réactiver, ou inscrivez-vous avec un autre e-mail.',
            domainControlledSubtitle: (workEmail: string | undefined) => `${workEmail} est un identifiant contrôlé par domaine pour un compte Expensify existant.`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `Faites un [essai](${testDriveURL})`,
                description: ({testDriveURL}) => `[Découvrez rapidement le produit](${testDriveURL}) pour voir pourquoi Expensify est le moyen le plus rapide de gérer vos dépenses.`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `Faites un [essai](${testDriveURL})`,
                description: ({testDriveURL}) => `Essayez-nous en [prenant le volant](${testDriveURL}) et offrez à votre équipe *3&nbsp;mois gratuits d’Expensify&nbsp;!*`,
            },
            addExpenseApprovalsTask: {
                title: 'Ajouter des approbations de dépenses',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *Ajoutez des approbations de dépenses* pour examiner les dépenses de votre équipe et les garder sous contrôle.

                        Voici comment faire :

                        1. Allez dans *Espaces de travail*.
                        2. Sélectionnez votre espace de travail.
                        3. Cliquez sur *Plus de fonctionnalités*.
                        4. Activez *Workflows*.
                        5. Accédez à *Workflows* dans l’éditeur d’espace de travail.
                        6. Activez *Approbations*.
                        7. Vous serez défini comme approbateur de dépenses. Vous pourrez changer cela pour n’importe quel administrateur une fois que vous aurez invité votre équipe.

                        [Afficher plus de fonctionnalités](${workspaceMoreFeaturesLink}).`),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[Créer](${workspaceConfirmationLink}) un espace de travail`,
                description: 'Créez un espace de travail et configurez les paramètres avec l’aide de votre chargé de compte !',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `Créer un [espace de travail](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *Créez un espace de travail* pour suivre les dépenses, scanner les reçus, discuter, et plus encore.

                        1. Cliquez sur *Espaces de travail* > *Nouvel espace de travail*.

                        *Votre nouvel espace de travail est prêt !* [Découvrez-le](${workspaceSettingsLink}).`),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `Configurer les [catégories](${workspaceCategoriesLink})`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *Configurez les catégories* pour que votre équipe puisse coder les dépenses et faciliter le reporting.

                        1. Cliquez sur *Espaces de travail*.
                        2. Sélectionnez votre espace de travail.
                        3. Cliquez sur *Catégories*.
                        4. Désactivez les catégories dont vous n’avez pas besoin.
                        5. Ajoutez vos propres catégories en haut à droite.

                        [Accéder aux paramètres des catégories de l’espace de travail](${workspaceCategoriesLink}).
                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: 'Créer une dépense',
                description: Str.dedent(`
                    *Créez une dépense* en saisissant un montant ou en scannant un reçu.


                    1. Cliquez sur le bouton *+*.
                    2. Choisissez *Créer une dépense*.
                    3. Saisissez un montant ou scannez un reçu.
                    4. Ajoutez l’e-mail ou le numéro de téléphone de votre responsable.
                    5. Cliquez sur *Créer*.

                    Et c’est terminé !
                `),
            },
            adminSubmitExpenseTask: {
                title: 'Créer une dépense',
                description: Str.dedent(`
                    *Créez une dépense* en saisissant un montant ou en scannant un reçu.


                    1. Cliquez sur le bouton *+*.
                    2. Choisissez *Créer une dépense*.
                    3. Saisissez un montant ou scannez un reçu.
                    4. Confirmez les détails.
                    5. Cliquez sur *Créer*.

                    Et voilà, c'est terminé !
                `),
            },
            trackExpenseTask: {
                title: 'Suivre une dépense',
                description: Str.dedent(`
                    *Enregistrez une dépense* dans n’importe quelle devise, que vous ayez un reçu ou non.

                    1. Cliquez sur le bouton *+*.
                    2. Choisissez *Créer une dépense*.
                    3. Saisissez un montant ou scannez un reçu.
                    4. Choisissez votre espace *personnel*.
                    5. Cliquez sur *Créer*.

                    Et voilà ! Oui, c’est aussi simple que ça.
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `Connecter${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : 'à'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'votre' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        Connectez ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'votre' : 'à'} ${integrationName} pour profiter d’un codage automatique des dépenses et d’une synchronisation qui simplifient la clôture de fin de mois.

                        1. Cliquez sur *Espaces de travail*.
                        2. Sélectionnez votre espace de travail.
                        3. Cliquez sur *Connexions*.
                        4. Recherchez ${integrationName}.
                        5. Cliquez sur *Connecter*.

                        [Accéder à la comptabilité](${workspaceAccountingLink}).
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `Connectez [vos cartes d’entreprise](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        Connectez les cartes que vous avez déjà pour importer automatiquement les transactions, faire correspondre les reçus et faciliter le rapprochement.

                        1. Cliquez sur *Espaces de travail*.
                        2. Sélectionnez votre espace de travail.
                        3. Cliquez sur *Cartes d’entreprise*.
                        4. Suivez les instructions pour connecter vos cartes.

                        [Aller aux cartes d’entreprise](${corporateCardLink}).`),
            },
            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `Invitez [votre équipe](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Invitez votre équipe* sur Expensify afin qu’elle puisse commencer à suivre ses dépenses dès aujourd’hui.

                        1. Cliquez sur *Espaces de travail*.
                        2. Sélectionnez votre espace de travail.
                        3. Cliquez sur *Membres* > *Inviter un membre*.
                        4. Saisissez des e-mails ou des numéros de téléphone.
                        5. Ajoutez un message d’invitation personnalisé si vous le souhaitez !

                        [Aller aux membres de l’espace de travail](${workspaceMembersLink}).
                    `),
            },
            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `Configurer les [catégories](${workspaceCategoriesLink}) et les [tags](${workspaceTagsLink})`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *Configurez des catégories et des tags* afin que votre équipe puisse comptabiliser les dépenses pour faciliter les rapports.

                        Importez-les automatiquement en [connectant votre logiciel de comptabilité](${workspaceAccountingLink}), ou configurez-les manuellement dans les [paramètres de votre espace de travail](${workspaceCategoriesLink}).`),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `Configurer les [tags](${workspaceTagsLink})`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        Utilisez les tags pour ajouter des détails supplémentaires sur les dépenses, comme les projets, les clients, les lieux et les services. Si vous avez besoin de plusieurs niveaux de tags, vous pouvez passer au plan Control.

                        1. Cliquez sur *Espaces de travail*.
                        2. Sélectionnez votre espace de travail.
                        3. Cliquez sur *Plus de fonctionnalités*.
                        4. Activez *Tags*.
                        5. Accédez à *Tags* dans l’éditeur d’espace de travail.
                        6. Cliquez sur *+ Ajouter un tag* pour créer les vôtres.

                        [Afficher plus de fonctionnalités](${workspaceMoreFeaturesLink}).

                    `),
            },
            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `Invitez votre [comptable](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Invitez votre comptable* à collaborer sur votre espace de travail et à gérer les dépenses de votre entreprise.

                        1. Cliquez sur *Espaces de travail*.
                        2. Sélectionnez votre espace de travail.
                        3. Cliquez sur *Membres*.
                        4. Cliquez sur *Inviter un membre*.
                        5. Saisissez l’adresse e-mail de votre comptable.

                        [Invitez votre comptable maintenant](${workspaceMembersLink}).`),
            },
            startChatTask: {
                title: 'Commencer une discussion',
                description: Str.dedent(`
                    *Lancez une discussion* avec n'importe qui en utilisant son e-mail ou son numéro de téléphone.

                    1. Cliquez sur le bouton *+*.
                    2. Choisissez *Démarrer une discussion*.
                    3. Saisissez une adresse e-mail ou un numéro de téléphone.

                    S'ils n'utilisent pas encore Expensify, ils recevront automatiquement une invitation.

                    Chaque discussion sera également envoyée par e-mail ou SMS, et ils pourront y répondre directement.
                `),
            },
            splitExpenseTask: {
                title: 'Diviser une dépense',
                description: Str.dedent(`
                    *Répartissez les dépenses* avec une ou plusieurs personnes.

                    1. Cliquez sur le bouton *+*.
                    2. Choisissez *Démarrer une discussion*.
                    3. Saisissez des e-mails ou des numéros de téléphone.
                    4. Cliquez sur le bouton *+* gris dans la discussion > *Répartir la dépense*.
                    5. Créez la dépense en sélectionnant *Manuel*, *Scan* ou *Distance*.

                    N’hésitez pas à ajouter plus de détails si vous le souhaitez, ou envoyez-la simplement. Nous allons faire en sorte que vous soyez remboursé !
                `),
            },
            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `Examinez les [paramètres de votre espace de travail](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        Voici comment examiner et mettre à jour les paramètres de votre espace de travail :
                        1. Cliquez sur Espaces de travail.
                        2. Sélectionnez votre espace de travail.
                        3. Examinez et mettez à jour vos paramètres.
                        [Accéder à votre espace de travail.](${workspaceSettingsLink})`),
            },
            createReportTask: {
                title: 'Créez votre première note de frais',
                description: Str.dedent(`
                    Voici comment créer une note de frais :

                    1. Cliquez sur le bouton *+*.
                    2. Choisissez *Créer une note de frais*.
                    3. Cliquez sur *Ajouter une dépense*.
                    4. Ajoutez votre première dépense.

                    Et voilà, c’est terminé !
                `),
            },
            addWorkEmailTask: {
                title: 'Ajoutez votre adresse e-mail professionnelle',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. Ouvrez [Ajouter une adresse professionnelle](${workEmailLink}).
                        2. Saisissez votre adresse e-mail professionnelle.
                        3. Entrez le code que nous vous envoyons par e-mail.
                        4. Choisissez un espace de travail à rejoindre, ou cliquez sur *Demander à rejoindre* pour envoyer une demande au responsable de l'espace de travail.
                    `),
            },
            validateEmailTask: {
                title: 'Validez votre e-mail',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. Ouvrez [Valider votre compte](${validateEmailLink}).
                        2. Saisissez le code que nous avons envoyé à ${workEmail}.
                        3. Choisissez un espace de travail à rejoindre ou cliquez sur *Demander à rejoindre* pour envoyer une demande au responsable de l’espace de travail.
                    `),
            },
            joinWorkspaceTask: {
                title: 'Rejoindre l’espace de travail de votre entreprise',
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. Ouvrez [Rejoindre un espace de travail](${joinWorkspaceLink}).
                        2. Trouvez votre équipe dans la liste. Chaque équipe affiche son responsable et le nombre de personnes qu’elle compte, des plus grandes aux plus petites. Cliquez sur *Afficher plus* si vous ne voyez pas la vôtre.
                        3. Cliquez sur *Rejoindre maintenant*, ou sur *Demander à rejoindre* si une approbation d’un administrateur est nécessaire.
                    `),
            },
        } satisfies Record<string, Pick<OnboardingTask, 'title' | 'description'>>,
        testDrive: {
            name: ({testDriveURL}: {testDriveURL?: string}) => (testDriveURL ? `Faites un [essai](${testDriveURL})` : 'Faites un essai'),
            embeddedDemoIframeTitle: 'Essai gratuit',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: 'Se faire rembourser est aussi simple qu’envoyer un message. Passons en revue les bases.',
            onboardingPersonalSpendMessage: 'Voici comment suivre vos dépenses en quelques clics.',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # Votre essai gratuit a commencé ! Configurons tout cela.
                        👋 Bonjour, je suis votre chargé de compte Expensify. J’ai déjà créé un espace de travail pour vous aider à gérer les reçus et les dépenses de votre équipe. Pour tirer le meilleur parti de votre essai gratuit de 30 jours, il vous suffit de suivre les dernières étapes de configuration ci-dessous !
                    `)
                    : Str.dedent(`
                        # Votre essai gratuit a commencé ! Configurons tout cela.
                        👋 Bonjour, je suis votre chargé de compte Expensify. Maintenant que vous avez créé un espace de travail, profitez au maximum de vos 30 jours d’essai gratuit en suivant les étapes ci-dessous !
                    `),
            onboardingTrackWorkspaceMessage: 'Pour tirer le meilleur parti de votre essai gratuit de 30 jours, suivez les étapes restantes ci-dessous :',
            onboardingChatSplitMessage: 'Partager des notes de frais avec des amis est aussi simple que d’envoyer un message. Voici comment faire.',
            onboardingAdminMessage: 'Découvrez comment gérer l’espace de travail de votre équipe en tant qu’administrateur et soumettre vos propres dépenses.',
            onboardingTestDriveReceiverMessage: '*Vous bénéficiez de 3 mois gratuits ! Commencez ci-dessous.*',
            onboardingJoinWorkspaceAddWorkEmailMessage:
                'Comme vous cherchez à rejoindre l’espace de travail de votre entreprise, je n’en ai pas créé pour vous. Ajoutez votre adresse e-mail professionnelle et je vérifierai à quels espaces de travail de votre entreprise vous pouvez vous joindre.',
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `Puisque vous souhaitez rejoindre l’espace de travail de votre entreprise, je n’en ai pas créé pour vous. Vérifiez votre adresse e-mail et je verrai quels espaces de travail sur ${companyDomain} vous pouvez rejoindre.`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `Comme vous cherchez à rejoindre l’espace de travail de votre entreprise, je n’en ai pas créé pour vous. Votre équipe sur ${companyDomain} est déjà sur Expensify. [Découvrez les espaces de travail que vous pouvez rejoindre.](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage:
                'Il ne semble pas que votre entreprise ait des espaces de travail auxquels vous pouvez vous joindre. Veuillez contacter votre administrateur et lui demander de vous inviter dans son espace de travail.',
        },
        workspace: {
            title: 'Restez organisé avec un espace de travail',
            subtitle: 'Débloquez des outils puissants pour simplifier votre gestion des dépenses, le tout à un seul endroit. Avec un espace de travail, vous pouvez :',
            explanationModal: {
                descriptionOne: 'Suivez et organisez les reçus',
                descriptionTwo: 'Catégoriser et taguer les dépenses',
                descriptionThree: 'Créer et partager des notes de frais',
            },
            price: (price?: string) => `Essayez-le gratuitement pendant 30 jours, puis passez à l’offre supérieure pour seulement <strong>${price ?? '5 $'}/utilisateur/mois</strong>.`,
            createWorkspace: 'Créer un espace de travail',
        },
        confirmWorkspace: {
            title: 'Confirmer l’espace de travail',
            subtitle:
                'Créez un espace de travail pour suivre les reçus, rembourser les dépenses, gérer les déplacements, créer des notes de frais et bien plus — le tout à la vitesse d’une discussion.',
        },
        inviteMembers: {
            title: 'Inviter des membres',
            subtitle: 'Ajoutez votre équipe ou invitez votre comptable. Plus on est de fous, plus on rit !',
        },
        workEmail2FAError: 'Cette connexion est un compte existant avec l’authentification à deux facteurs (2FA) activée.',
        singleSignOnError: 'Cette connexion correspond à un compte existant avec SSO/SAML activé.',
    },
    featureTraining: {
        doNotShowAgain: 'Ne plus m’afficher ceci',
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: 'Le nom ne peut pas contenir de caractères spéciaux',
            containsReservedWord: 'Le nom ne peut pas contenir les mots Expensify ou Concierge',
            hasInvalidCharacter: 'Le nom ne peut pas contenir de virgule ni de point-virgule',
            requiredFirstName: 'Le prénom ne peut pas être vide',
        },
    },
    privatePersonalDetails: {
        enterLegalName: 'Quel est votre nom légal ?',
        enterDateOfBirth: 'Quelle est votre date de naissance ?',
        enterAddress: 'Quelle est votre adresse ?',
        enterPhoneNumber: 'Quel est votre numéro de téléphone ?',
        personalDetails: 'Informations personnelles',
        privateDataMessage: 'Ces informations sont utilisées pour les déplacements et les paiements. Elles ne s’affichent jamais sur votre profil public.',
        basicDetails: 'Détails de base',
        legalName: 'Nom légal',
        legalFirstName: 'Prénom légal',
        legalLastName: 'Nom de famille légal',
        address: 'Adresse du domicile',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} utilise cette adresse pour les exclusions de déplacements domicile-travail.`,
        error: {
            dateShouldBeBefore: (dateString: string) => `La date doit être antérieure au ${dateString}`,
            dateShouldBeAfter: (dateString: string) => `La date doit être postérieure au ${dateString}`,
            cannotIncludeCommaOrSemicolon: 'Le nom ne peut pas contenir de virgule ni de point-virgule',
            incorrectZipFormat: (zipFormat?: string) => `Format de code postal incorrect${zipFormat ? `Format acceptable : ${zipFormat}` : ''}`,
            invalidPhoneNumber: `Veuillez vous assurer que le numéro de téléphone est valide (p. ex. ${CONST.EXAMPLE_PHONE_NUMBER})`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: 'Le lien a été renvoyé',
        weSentYouSecuritySignInLink: (login: string, loginType: string) => `J’ai envoyé un lien de connexion sécurisé à ${login}. Veuillez vérifier votre ${loginType} pour vous connecter.`,
        resendLink: 'Renvoyer le lien',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) =>
            `Pour valider ${secondaryLogin}, veuillez renvoyer le code de sécurité depuis les paramètres de compte de ${primaryLogin}.`,
        noLongerHaveAccess: (primaryLogin: string) => `Si vous n'avez plus accès à ${primaryLogin}, veuillez dissocier vos comptes.`,
        unlink: 'Dissocier',
        linkSent: 'Lien envoyé !',
        successfullyUnlinkedLogin: 'Connexion secondaire dissociée avec succès !',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login: string) =>
            `Notre fournisseur d’e-mails a temporairement suspendu les e-mails vers ${login} en raison de problèmes de distribution. Pour débloquer votre connexion, veuillez suivre les étapes suivantes :`,
        confirmThat: (login: string) =>
            `<strong>Confirmez que ${login} est correctement orthographié et qu’il s’agit d’une adresse e-mail réelle et valide.</strong> Les alias e-mail tels que « expenses@domain.com » doivent avoir accès à leur propre boîte de réception pour être un identifiant Expensify valide.`,
        ensureYourEmailClient: `<strong>Assurez-vous que votre client de messagerie autorise les e-mails provenant de expensify.com.</strong> Vous trouverez des instructions pour effectuer cette étape <a href="${CONST.SET_NOTIFICATION_LINK}">ici</a>, mais il se peut que vous ayez besoin de l’aide de votre service informatique pour configurer vos paramètres de messagerie.`,
        onceTheAbove: `Une fois les étapes ci-dessus terminées, veuillez contacter <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a> pour débloquer votre connexion.`,
    },
    openAppFailureModal: {
        title: 'Un problème est survenu...',
        subtitle: `Nous n’avons pas pu charger toutes vos données. Nous en avons été informés et examinons le problème. Si cela persiste, veuillez contacter`,
        refreshAndTryAgain: 'Actualisez et réessayez',
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login: string) => `Nous n’avons pas pu envoyer de SMS à ${login}, nous l’avons donc suspendu temporairement. Veuillez essayer de valider votre numéro :`,
        validationSuccess: 'Votre numéro a été validé ! Cliquez ci-dessous pour envoyer un nouveau code de sécurité de connexion.',
        validationFailed: ({timeText}: {timeText: string}) =>
            timeText ? `Patientez encore un peu ! Vous devez attendre ${timeText} avant d’essayer de valider à nouveau votre numéro.` : 'Veuillez patienter un instant avant de réessayer.',
    },
    welcomeSignUpForm: {
        join: 'Rejoindre',
        smsConsentIntro: 'En fournissant mon numéro de téléphone :',
        transactionalSMSConsent: "J'accepte de recevoir des alertes transactionnelles concernant mon compte de la part d'Expensify.",
        marketingSMSConsent: "J'accepte de recevoir des SMS marketing d'Expensify.",
        termsWithSMSRates: `<muted-text-xs>En vous connectant, vous acceptez les <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Conditions d'utilisation</a> et la <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Politique de confidentialité</a>. Des frais standard de messagerie et de données peuvent s'appliquer. La fréquence des messages varie. Répondez HELP pour obtenir de l'aide. Répondez STOP pour vous désabonner.</muted-text-xs>`,
    },
    detailsPage: {
        localTime: 'Heure locale',
    },
    newChatPage: {
        startGroup: 'Commencer le groupe',
        addToGroup: 'Ajouter au groupe',
        addUserToGroup: (username: string) => `Ajouter ${username} au groupe`,
    },
    yearPickerPage: {
        year: 'Année',
        selectYear: 'Veuillez sélectionner une année',
    },
    notFound: {
        chatYouLookingForCannotBeFound: 'La discussion que vous recherchez est introuvable.',
        getMeOutOfHere: 'Faites-moi sortir d’ici',
        iouReportNotFound: 'Les détails de paiement que vous recherchez sont introuvables.',
        notHere: 'Hmm... ce n’est pas ici',
        pageNotFound: 'Oups, cette page est introuvable',
        noAccess: 'Cette discussion ou cette dépense a peut-être été supprimée ou vous n’y avez pas accès.\n\nPour toute question, veuillez contacter concierge@expensify.com',
        goBackHome: 'Retourner à la page d’accueil',
        commentYouLookingForCannotBeFound: 'Le commentaire que vous recherchez est introuvable.',
        goToChatInstead: 'Allez plutôt dans le chat.',
        contactConcierge: 'Pour toute question, veuillez contacter concierge@expensify.com',
    },
    errorPage: {
        title: ({isBreakLine}: {isBreakLine: boolean}) => `Oups... ${isBreakLine ? '\n' : ''}Un problème est survenu`,
        subtitle: 'Votre demande n’a pas pu être effectuée. Veuillez réessayer plus tard.',
        wrongTypeSubtitle: 'Cette recherche n’est pas valide. Essayez de modifier vos critères de recherche.',
    },
    statusPage: {
        status: 'Statut',
        statusExplanation: 'Définissez votre statut avec un emoji et un message facultatif.',
        today: 'Aujourd’hui',
        clearStatus: 'Effacer le statut',
        save: 'Enregistrer',
        message: 'Message',
        timePeriods: {
            never: 'Jamais',
            thirtyMinutes: '30 minutes',
            oneHour: '1 heure',
            afterToday: 'Aujourd’hui',
            afterWeek: 'Une semaine',
            custom: 'Personnalisé',
        },
        untilTomorrow: 'Jusqu’à demain',
        untilTime: (time: string) => `Jusqu’à ${time}`,
        date: 'Date',
        time: 'Heure',
        clearAfter: 'Effacer après',
        whenClearStatus: 'Quand devons-nous effacer votre statut ?',
        setVacationDelegate: `Définissez un délégué de vacances pour approuver les notes de frais en votre nom pendant votre absence du bureau.`,
        cannotSetVacationDelegate: `Vous ne pouvez pas définir un délégué de vacances car vous êtes actuellement le délégué des membres suivants :`,
        addVacationDelegate: 'Ajouter un délégué de vacances',
        vacationDelegateError: 'Une erreur s’est produite lors de la mise à jour de votre remplaçant de congés.',
        asVacationDelegate: (nameOrEmail: string) => `en tant que délégué de vacances de ${nameOrEmail}`,
        toAsVacationDelegate: (submittedToName: string, vacationDelegateName: string) => `à ${submittedToName} en tant que délégué de congés pour ${vacationDelegateName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate: string) =>
                `<strong>${delegate}</strong> n'est pas membre des espaces de travail ci-dessous. Les administrateurs des espaces de travail que vous ne gérez pas seront invités à l'ajouter.`,
            notAMemberInviteThemNow: (delegate: string) => `<strong>${delegate}</strong> n'est pas membre des espaces de travail ci-dessous. Voulez-vous l'inviter maintenant ?`,
            notAMemberMixed: (delegate: string) =>
                `<strong>${delegate}</strong> n'est pas membre des espaces de travail ci-dessous. Les administrateurs des espaces de travail que vous ne gérez pas seront invités à l'ajouter. Voulez-vous l'inviter dès maintenant à ceux dont vous êtes administrateur ?`,
            youAreAMemberOf: 'Vous êtes membre de ces espaces de travail :',
            youAreAnAdminOf: 'Vous êtes administrateur de ces espaces de travail :',
            chooseDelegate: 'Choisir un délégué',
            clearAfterRecommended: 'Effacer après (recommandé)',
            willClearOn: (date: string) => `Le délégué de vacances sera supprimé le ${date}`,
            until: (date: string) => `Jusqu’au ${date}`,
            removeDelegate: 'Supprimer le délégué de vacances',
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}, terminé`,
    stepCounter: (step: number, total?: number, text?: string) => {
        let result = `Étape ${step}`;
        if (total) {
            result = `${result} of ${total}`;
        }
        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: 'Infos bancaires',
        confirmBankInfo: 'Confirmer les informations bancaires',
        manuallyAdd: 'Ajouter manuellement votre compte bancaire',
        letsDoubleCheck: 'Vérifions une seconde fois que tout est correct.',
        accountEnding: 'Compte se terminant par',
        thisBankAccount: 'Ce compte bancaire sera utilisé pour les paiements professionnels dans votre espace de travail',
        accountNumber: 'Numéro de compte',
        routingNumber: 'Numéro de routage',
        chooseAnAccountBelow: 'Choisissez un compte ci-dessous',
        addBankAccount: 'Ajouter un compte bancaire',
        chooseAnAccount: 'Choisissez un compte',
        connectOnlineWithPlaid: 'Connectez-vous à votre banque',
        connectManually: 'Connecter manuellement',
        desktopConnection: 'Remarque : pour vous connecter à Chase, Wells Fargo, Capital One ou Bank of America, veuillez cliquer ici pour terminer cette procédure dans un navigateur.',
        yourDataIsSecure: 'Vos données sont sécurisées',
        toGetStarted:
            'Ajoutez un compte bancaire pour rembourser des dépenses, émettre des Cartes Expensify, encaisser des paiements de factures et payer des factures, le tout à partir d’un seul endroit.',
        plaidBodyCopy: 'Offrez à vos employés un moyen plus simple de payer – et d’être remboursés – pour les dépenses de l’entreprise.',
        checkHelpLine: 'Votre numéro de routage et votre numéro de compte se trouvent sur un chèque lié à ce compte.',
        bankAccountPurposeTitle: 'Que voulez-vous faire avec votre compte bancaire?',
        getReimbursed: 'Être remboursé',
        getReimbursedDescription: "Par l'employeur ou d'autres",
        makePayments: 'Effectuer des paiements professionnels',
        makePaymentsDescription: 'Payer des dépenses ou émettre des Cartes Expensify',
        hasPhoneLoginError: (contactMethodRoute: string) =>
            `Pour connecter un compte bancaire, veuillez <a href="${contactMethodRoute}">ajouter une adresse e-mail comme identifiant principal</a> puis réessayer. Vous pouvez ajouter votre numéro de téléphone comme identifiant secondaire.`,
        hasBeenThrottledError: 'Une erreur s’est produite lors de l’ajout de votre compte bancaire. Veuillez patienter quelques minutes, puis réessayer.',
        hasCurrencyError: (workspaceRoute: string) =>
            `Oups ! Il semble que la devise de votre espace de travail soit définie sur une devise différente du dollar américain (USD). Pour continuer, veuillez accéder aux <a href="${workspaceRoute}">paramètres de votre espace de travail</a>, la définir sur USD, puis réessayer.`,
        bbaAdded: 'Compte bancaire professionnel ajouté !',
        bbaAddedDescription: 'Il est prêt à être utilisé pour les paiements.',
        lockedBankAccount: 'Compte bancaire verrouillé',
        unlockBankAccount: 'Déverrouiller le compte bancaire',
        youCantPayThis: `Vous ne pouvez pas payer ce rapport car vous avez un <a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">compte bancaire verrouillé</a>. Appuyez ci-dessous et le Concierge vous aidera à le déverrouiller.`,
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Expensify Business Bank Account ${maskedAccountNumber}</h1><p>Merci d'avoir soumis une demande de déblocage de votre compte bancaire. Les demandes de retrait peuvent être rejetées en raison de fonds insuffisants ou si le compte bancaire n'a pas été activé pour le prélèvement automatique. Nous examinerons votre dossier et vous contacterons si nous avons besoin d'informations supplémentaires pour résoudre ce problème.</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Expensify Business Bank Account ${maskedAccountNumber}\nMerci d'avoir soumis une demande de déblocage de votre compte bancaire. Les demandes de retrait peuvent être rejetées en raison de fonds insuffisants ou si le compte bancaire n'a pas été activé pour le prélèvement automatique. Nous examinerons votre dossier et vous contacterons si nous avons besoin d'informations supplémentaires pour résoudre ce problème.`,
        error: {
            youNeedToSelectAnOption: 'Veuillez sélectionner une option pour continuer',
            noBankAccountAvailable: 'Désolé, aucun compte bancaire n’est disponible',
            noBankAccountSelected: 'Veuillez choisir un compte',
            taxID: 'Veuillez saisir un numéro d’identification fiscale valide',
            website: 'Veuillez saisir un site web valide',
            zipCode: `Veuillez saisir un code postal valide au format : ${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}`,
            phoneNumber: 'Veuillez saisir un numéro de téléphone valide',
            email: 'Veuillez saisir une adresse e-mail valide',
            companyName: 'Veuillez saisir un nom d’entreprise valide',
            addressCity: 'Veuillez saisir une ville valide',
            addressStreet: 'Veuillez saisir une adresse postale valide',
            physicalAddressRequired: 'Une adresse physique est requise. Les boîtes postales et les services de réexpédition ne sont pas acceptés.',
            addressState: 'Veuillez sélectionner un État valide',
            incorporationDateFuture: 'La date de création ne peut pas être dans le futur',
            incorporationState: 'Veuillez sélectionner un État valide',
            industryCode: 'Veuillez saisir un code de classification de secteur valide comportant six chiffres',
            restrictedBusiness: 'Veuillez confirmer que l’entreprise ne figure pas sur la liste des entreprises restreintes',
            routingNumber: 'Veuillez saisir un numéro d’acheminement valide',
            accountNumber: 'Veuillez saisir un numéro de compte valide',
            routingAndAccountNumberCannotBeSame: 'Le code de routage et le numéro de compte ne peuvent pas être identiques',
            companyType: 'Veuillez sélectionner un type d’entreprise valide',
            tooManyAttempts:
                'En raison d’un nombre élevé de tentatives de connexion, cette option a été désactivée pendant 24 heures. Veuillez réessayer plus tard ou saisir les informations manuellement à la place.',
            address: 'Veuillez saisir une adresse valide',
            dob: 'Veuillez sélectionner une date de naissance valide',
            age: 'Doit avoir plus de 18 ans',
            ssnLast4: 'Veuillez saisir les 4 derniers chiffres valides de votre SSN',
            firstName: 'Veuillez saisir un prénom valide',
            lastName: 'Veuillez saisir un nom de famille valide',
            noDefaultDepositAccountOrDebitCardAvailable: 'Veuillez ajouter un compte de dépôt par défaut ou une carte de débit',
            validationAmounts: 'Les montants de validation que vous avez saisis sont incorrects. Veuillez vérifier votre relevé bancaire et réessayer.',
            ownershipPercentage: 'Veuillez saisir un nombre de pourcentage valide',
            deletePaymentBankAccount:
                'Ce compte bancaire ne peut pas être supprimé car il est utilisé pour les paiements par Carte Expensify. Si vous souhaitez tout de même supprimer ce compte, veuillez contacter Concierge.',
            sameDepositAndWithdrawalAccount: 'Les comptes de dépôt et de retrait sont identiques.',
        },
        unlockAlreadyRequestedTitle: 'Demande déjà soumise',
        unlockAlreadyRequestedDescription: 'Votre demande de déverrouillage de ce compte bancaire a déjà été envoyée. Concierge vous contactera si autre chose est nécessaire.',
    },
    listField: {
        editItem: ({name}: {name: string}) => `Modifier ${name}`,
        removeItem: ({name}: {name: string}) => `Supprimer ${name}`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `Exemple : ${example}`,
        fileCount: ({count}: {count: number}) => ({
            one: `${count} fichier`,
            other: `${count} fichiers`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `Doit contenir au moins ${minLength} caractères`,
            invalidFormat: ({example}: {example?: string}) => (example ? `Format invalide. Exemple : ${example}` : 'Format invalide'),
            invalidOption: "Choisissez l'une des options disponibles",
            outOfRange: ({min, max}: {min: number; max: number}) => `Saisissez une valeur entre ${min} et ${max}`,
            tooFewItems: ({min}: {min: number}) => `Ajoutez au moins ${min}`,
            tooManyItems: ({max}: {max: number}) => `Ajoutez au plus ${max}`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}, ${field} : ${error}`,
        },
        uploadFile: 'Importer un fichier',
        selectDocumentToUpload: 'Sélectionnez le document à importer',
        addItem: ({item}: {item: string}) => `Ajouter ${item}`,
        removeItemTitle: ({item}: {item: string}) => `Supprimer ${item} ?`,
        removeItemPrompt: ({name}: {name: string}) => `Voulez-vous vraiment supprimer ${name} ?`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `${label} se terminant par ${ending}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item} ${number}`,
        questionsChanged: 'Les questions de cette page ont changé',
        onFile: 'Enregistré',
        continueOffline: {
            title: 'Vous ne pouvez pas continuer hors ligne',
            prompt: 'Une connexion internet est nécessaire pour remplir ce formulaire. Ne vous inquiétez pas, nous enregistrerons votre progression et vous pourrez continuer lorsque vous serez de nouveau en ligne.',
            saveForLater: 'Enregistrer et remplir plus tard',
            progressSaved: 'Votre progression a été enregistrée',
            promptWithSensitiveAnswers:
                'Une connexion Internet est nécessaire pour remplir ce formulaire. Nous enregistrerons votre progression afin que vous puissiez continuer lorsque vous serez de nouveau en ligne. Pour votre sécurité, les informations sensibles ne sont pas enregistrées et devront être saisies à nouveau.',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'Le code SWIFT/BIC doit comporter 8 ou 11 caractères, avec 6 lettres suivies de 2 ou 5 lettres ou chiffres.',
        countrySelectionStepHeader: 'Où se situe votre compte bancaire ?',
        accountDetailsStepHeader: 'Quelles sont les informations de votre compte ?',
        accountTypeStepHeader: 'Quel type de compte est-ce ?',
        bankInformationStepHeader: 'Quelles sont vos coordonnées bancaires ?',
        accountHolderInformationStepHeader: 'Quelles sont les informations sur le titulaire du compte ?',
        howDoWeProtectYourData: 'Comment protégeons-nous vos données ?',
        currencyHeader: 'Quelle est la devise de votre compte bancaire ?',
        confirmationStepHeader: 'Vérifiez vos informations.',
        confirmationStepSubHeader: 'Vérifiez attentivement les détails ci-dessous et cochez la case des conditions pour confirmer.',
        toGetStarted: 'Ajoutez un compte bancaire personnel pour recevoir des remboursements, payer des factures ou activer le Portefeuille Expensify.',
        updatePersonalInfo: 'Mettre à jour le compte bancaire',
        updatePersonalInfoFailure: 'Impossible de mettre à jour les informations du compte bancaire. Veuillez réessayer plus tard.',
        updateSuccessTitle: 'Compte bancaire mis à jour !',
        updateSuccessHeader: 'Compte bancaire mis à jour',
        updateSuccessMessage: 'Félicitations, votre compte bancaire est configuré et prêt à recevoir des remboursements.',
        bankDetails: 'Coordonnées bancaires',
        accountHolderDetails: 'Détails du titulaire du compte',
        notices: {
            katakanaName:
                'Saisissez votre nom exactement tel qu’il apparaît sur votre compte bancaire japonais. Il est généralement écrit en カタカナ (katakana). Toute différence peut retarder ou entraîner le rejet de votre paiement.',
            alipayRecipients: 'Seuls les destinataires résidant en Chine continentale, à Hong Kong ou à Macao peuvent être payés via Alipay.',
            alipayLimits:
                'Alipay peut recevoir jusqu’à 50 000 CNY par paiement et entre 300 000 et 600 000 CNY par an. Des limites mensuelles sur le nombre de paiements peuvent également s’appliquer, selon l’objectif du paiement.',
            malaysianNonResidentLimit:
                'Les non-résidents disposant d’un compte bancaire en Malaisie ne peuvent recevoir que 10 000 ringgits malaisiens par jour. Un paiement dépassant cette limite peut conduire votre banque à fermer votre compte.',
        },
    },
    addPersonalBankAccountPage: {
        enterPassword: 'Saisissez le mot de passe Expensify',
        alreadyAdded: 'Ce compte a déjà été ajouté.',
        chooseAccountLabel: 'Compte',
        successTitle: 'Compte bancaire personnel ajouté !',
        successMessage: 'Félicitations, votre compte bancaire est configuré et prêt à recevoir des remboursements.',
        bankAccountAddedTitle: 'Compte bancaire ajouté !',
        bankAccountAddedMessage: 'Félicitations, votre compte bancaire personnel est configuré et prêt à recevoir des remboursements.',
    },
    attachmentView: {
        unknownFilename: 'Nom de fichier inconnu',
        passwordRequired: 'Veuillez saisir un mot de passe',
        passwordIncorrect: 'Mot de passe incorrect. Veuillez réessayer.',
        failedToLoadPDF: 'Échec du chargement du fichier PDF',
        pdfPasswordForm: {
            title: 'PDF protégé par mot de passe',
            infoText: 'Ce PDF est protégé par un mot de passe.',
            beforeLinkText: "S'il vous plaît",
            linkText: 'saisir le mot de passe',
            afterLinkText: 'pour l’afficher.',
            formLabel: 'Voir le PDF',
        },
        attachmentNotFound: 'Pièce jointe introuvable',
        loadTimedOut: 'Cette image met trop de temps à se charger.',
        retry: 'Réessayer',
    },
    messages: {
        errorMessageInvalidPhone: `Veuillez saisir un numéro de téléphone valide sans parenthèses ni tirets. Si vous êtes en dehors des États-Unis, veuillez inclure votre indicatif de pays (p. ex. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
        errorMessageInvalidEmail: 'E-mail invalide',
        userIsAlreadyMember: (login: string, name: string) => `${login} est déjà membre de ${name}`,
        userIsAlreadyAnAdmin: (login: string, name: string) => `${login} est déjà administrateur de ${name}`,
    },
    onfidoStep: {
        acceptTerms: 'En poursuivant la demande d’activation de votre Portefeuille Expensify, vous confirmez que vous avez lu, compris et accepté',
        facialScan: 'Politique et autorisation relatives à la reconnaissance faciale d’Onfido',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Politique et autorisation de numérisation faciale d’Onfido</a>, <a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>Confidentialité</a> et <a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>Conditions d’utilisation</a>.</muted-text-micro>`,
        verifyIdentity: 'Vérifier l’identité',
        letsVerifyIdentity: 'Vérifions votre identité',
        butFirst: `Mais d’abord, les choses ennuyeuses. Lisez le jargon juridique à l’étape suivante et cliquez sur « Accepter » quand vous êtes prêt.`,
        genericError: 'Une erreur s’est produite lors du traitement de cette étape. Veuillez réessayer.',
        cameraPermissionsNotGranted: 'Activer l’accès à l’appareil photo',
        cameraRequestMessage: 'Nous avons besoin d’accéder à votre appareil photo pour terminer la vérification de votre compte bancaire. Veuillez l’activer via Réglages > New Expensify.',
        microphonePermissionsNotGranted: 'Activer l’accès au microphone',
        microphoneRequestMessage: "Nous avons besoin d'accéder à votre microphone pour terminer la vérification du compte bancaire. Veuillez l'activer via Réglages > New Expensify.",
        originalDocumentNeeded: "Veuillez téléverser une image originale de votre pièce d'identité plutôt qu'une capture d'écran ou une image numérisée.",
        documentNeedsBetterQuality:
            "Votre pièce d'identité semble être endommagée ou présenter des éléments de sécurité manquants. Veuillez télécharger une image originale d'une pièce d'identité intacte, entièrement visible.",
        imageNeedsBetterQuality:
            'Il y a un problème avec la qualité de l’image de votre pièce d’identité. Veuillez téléverser une nouvelle image où l’ensemble de votre pièce d’identité est clairement visible.',
        selfieIssue: 'Un problème est survenu avec votre selfie/vidéo. Veuillez téléverser un selfie/vidéo en direct.',
        selfieNotMatching: 'Votre selfie/vidéo ne correspond pas à votre pièce d’identité. Veuillez téléverser un nouveau selfie/une nouvelle vidéo où votre visage est clairement visible.',
        selfieNotLive: 'Votre selfie/vidéo ne semble pas être une photo/vidéo en direct. Veuillez téléverser un selfie/une vidéo en direct.',
    },
    additionalDetailsStep: {
        headerTitle: 'Détails supplémentaires',
        helpText: 'Nous devons confirmer les informations suivantes avant que vous puissiez envoyer et recevoir de l’argent depuis votre portefeuille.',
        helpTextIdologyQuestions: 'Nous devons vous poser encore quelques questions pour terminer la vérification de votre identité.',
        helpLink: 'En savoir plus sur les raisons pour lesquelles nous en avons besoin.',
        legalFirstNameLabel: 'Prénom légal',
        legalMiddleNameLabel: 'Deuxième prénom légal',
        legalLastNameLabel: 'Nom de famille légal',
        selectAnswer: 'Veuillez sélectionner une réponse pour continuer',
        ssnFull9Error: 'Veuillez saisir un numéro de sécurité sociale valide à neuf chiffres',
        needSSNFull9: 'Nous rencontrons des difficultés pour vérifier votre SSN. Veuillez saisir les neuf chiffres complets de votre SSN.',
        weCouldNotVerify: 'Nous n’avons pas pu vérifier',
        pleaseFixIt: 'Veuillez corriger ces informations avant de continuer',
        failedKYCMessage: ({conciergeEmail}: {conciergeEmail: string}) =>
            `Nous n’avons pas pu vérifier votre identité. Veuillez réessayer plus tard ou contacter <a href="mailto:${conciergeEmail}">${conciergeEmail}</a> si vous avez des questions.`,
    },
    termsStep: {
        headerTitle: 'Conditions et frais',
        headerTitleRefactor: 'Frais et conditions',
        haveReadAndAgreePlain: 'J’ai lu et j’accepte de recevoir les communications électroniques.',
        haveReadAndAgree: `J’ai lu et j’accepte de recevoir les <a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">notifications électroniques</a>.`,
        agreeToThePlain: "J'accepte la politique de confidentialité et l'accord de portefeuille.",
        agreeToThe: (walletAgreementUrl: string) =>
            `J’accepte la <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">politique de confidentialité</a> et le <a href="${walletAgreementUrl}">contrat du portefeuille</a>.`,
        enablePayments: 'Activer les paiements',
        monthlyFee: 'Frais mensuels',
        inactivity: 'Inactivité',
        noOverdraftOrCredit: 'Aucune fonction de découvert/crédit.',
        electronicFundsWithdrawal: 'Prélèvement de fonds électroniques',
        standard: 'Standard',
        reviewTheFees: 'Jetez un œil à certains frais.',
        checkTheBoxes: 'Veuillez cocher les cases ci-dessous.',
        agreeToTerms: 'Acceptez les conditions et vous serez prêt à démarrer !',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram: string) => `Le portefeuille Expensify est émis par ${walletProgram}.`,
            perPurchase: 'Par achat',
            atmWithdrawal: 'Retrait au distributeur',
            cashReload: 'Rechargement en espèces',
            inNetwork: 'dans le réseau',
            outOfNetwork: 'hors réseau',
            atmBalanceInquiry: 'Consultation du solde au DAB (dans ou hors réseau)',
            customerService: 'Service client (automatisé ou agent en direct)',
            inactivityAfterTwelveMonths: 'Inactivité (après 12 mois sans transaction)',
            weChargeOneFee: 'Nous facturons 1 autre type de frais. Il s’agit :',
            fdicInsurance: 'Vos fonds sont éligibles à la garantie de la FDIC.',
            generalInfo: `Pour des informations générales sur les comptes prépayés, visitez <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>.`,
            conditionsDetails: `Pour plus de détails et les conditions relatives à tous les frais et services, consultez <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> ou appelez le +1 833-400-0904.`,
            electronicFundsWithdrawalInstant: 'Retrait de fonds électronique (instantané)',
            electronicFundsInstantFeeMin: (amount: string) => `(min. ${amount})`,
        },
        longTermsForm: {
            listOfAllFees: 'Liste de tous les frais du Portefeuille Expensify',
            typeOfFeeHeader: 'Tous les frais',
            feeAmountHeader: 'Montant',
            moreDetailsHeader: 'Détails',
            openingAccountTitle: 'Ouverture d’un compte',
            openingAccountDetails: "Il n'y a pas de frais pour ouvrir un compte.",
            monthlyFeeDetails: 'Il n’y a pas de frais mensuels.',
            customerServiceTitle: 'Service client',
            customerServiceDetails: 'Il n’y a aucuns frais de service client.',
            inactivityDetails: 'Il n’y a pas de frais d’inactivité.',
            sendingFundsTitle: 'Envoyer des fonds à un autre titulaire de compte',
            sendingFundsDetails: 'Aucun frais n’est appliqué pour envoyer des fonds à un autre titulaire de compte en utilisant votre solde, votre compte bancaire ou votre carte de débit.',
            electronicFundsStandardDetails:
                'Aucun frais n’est appliqué pour transférer des fonds de votre Portefeuille Expensify vers votre compte bancaire en utilisant l’option standard. Ce virement est généralement effectué sous 1 à 3 jours ouvrables.',
            electronicFundsInstantDetails: (percentage: string, amount: string) =>
                'Des frais s’appliquent pour transférer des fonds de votre Portefeuille Expensify vers votre carte de débit liée en utilisant l’option de transfert instantané. Ce transfert est généralement effectué en quelques minutes.' +
                `Les frais s’élèvent à ${percentage} % du montant du virement (avec des frais minimum de ${amount}).`,
            fdicInsuranceBancorp: (amount: string) =>
                `Vos fonds sont éligibles à l’assurance de la FDIC. Vos fonds seront détenus ou transférés à ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, une institution assurée par la FDIC.` +
                `Une fois là-bas, vos fonds sont assurés jusqu'à ${amount} par la FDIC au cas où ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK} ferait défaut, si des exigences spécifiques en matière d’assurance des dépôts sont respectées et que votre carte est enregistrée. Voir ${CONST.TERMS.FDIC_PREPAID} pour plus de détails.`,
            contactExpensifyPayments: `Contactez ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} en appelant le +1 833-400-0904, par e-mail à ${CONST.EMAIL.CONCIERGE} ou connectez-vous sur ${CONST.NEW_EXPENSIFY_URL}.`,
            generalInformation: `Pour des informations générales sur les comptes prépayés, consultez ${CONST.TERMS.CFPB_PREPAID}. Si vous avez une réclamation concernant un compte prépayé, appelez le Consumer Financial Protection Bureau au 1-855-411-2372 ou consultez ${CONST.TERMS.CFPB_COMPLAINT}.`,
            printerFriendlyView: 'Voir la version imprimable',
            automated: 'Automatisé',
            liveAgent: 'Agent en direct',
            instant: 'Instantané',
            electronicFundsInstantFeeMin: (amount: string) => `Min ${amount}`,
        },
    },
    activateStep: {
        headerTitle: 'Activer les paiements',
        activatedTitle: 'Portefeuille activé !',
        activatedMessage: 'Félicitations, votre portefeuille est configuré et prêt à effectuer des paiements.',
        checkBackLaterTitle: 'Une minute…',
        checkBackLaterMessage: 'Nous examinons encore vos informations. Veuillez revenir plus tard.',
        continueToPayment: 'Continuer vers le paiement',
        continueToTransfer: 'Continuer le virement',
    },
    companyStep: {
        headerTitle: 'Informations sur l’entreprise',
        subtitle: 'Presque terminé ! Pour des raisons de sécurité, nous devons confirmer certaines informations :',
        legalBusinessName: 'Raison sociale',
        companyWebsite: 'Site web de l’entreprise',
        taxIDNumber: 'Numéro d’identification fiscale',
        taxIDNumberPlaceholder: '9 chiffres',
        companyType: 'Type d’entreprise',
        incorporationDate: 'Date de constitution',
        incorporationState: 'État de constitution',
        industryClassificationCode: 'Code de classification de l’activité',
        confirmCompanyIsNot: 'Je confirme que cette entreprise ne figure pas sur la',
        listOfRestrictedBusinesses: 'liste d’activités commerciales restreintes',
        incorporationDatePlaceholder: 'Date de début (aaaa-mm-jj)',
        incorporationTypes: {
            LLC: 'SARL',
            CORPORATION: 'Société',
            PARTNERSHIP: 'Partenariat',
            COOPERATIVE: 'Coopérative',
            SOLE_PROPRIETORSHIP: 'Entreprise individuelle',
            OTHER: 'Autre',
        },
        industryClassification: 'Dans quel secteur d’activité l’entreprise est-elle classée ?',
        industryClassificationCodePlaceholder: 'Rechercher un code de classification sectorielle',
    },
    requestorStep: {
        headerTitle: 'Informations personnelles',
        learnMore: 'En savoir plus',
        isMyDataSafe: 'Mes données sont-elles en sécurité ?',
    },
    personalInfoStep: {
        personalInfo: 'Informations personnelles',
        enterYourLegalFirstAndLast: 'Quel est votre nom légal ?',
        legalFirstName: 'Prénom légal',
        legalLastName: 'Nom de famille légal',
        legalName: 'Nom légal',
        legalNameSubtitle: 'Veuillez saisir votre nom légal complet tel qu’il apparaît sur votre pièce d’identité.',
        enterYourDateOfBirth: 'Quelle est votre date de naissance ?',
        enterTheLast4: 'Quels sont les quatre derniers chiffres de votre numéro de Sécurité sociale ?',
        dontWorry: 'Ne vous inquiétez pas, nous ne faisons aucun contrôle de crédit personnel !',
        last4SSN: '4 derniers chiffres du SSN',
        enterYourAddress: 'Quelle est votre adresse ?',
        address: 'Adresse',
        addressSubtitle: 'Une adresse physique est requise. Les boîtes postales et les services de réexpédition ne sont pas acceptés.',
        letsDoubleCheck: 'Vérifions une seconde fois que tout est correct.',
        byAddingThisBankAccount: 'En ajoutant ce compte bancaire, vous confirmez que vous avez lu, compris et accepté',
        whatsYourLegalName: 'Quel est votre nom légal ?',
        whatsYourDOB: 'Quelle est votre date de naissance ?',
        whatsYourAddress: 'Quelle est votre adresse ?',
        whatsYourSSN: 'Quels sont les quatre derniers chiffres de votre numéro de Sécurité sociale ?',
        noPersonalChecks: 'Ne vous inquiétez pas, aucun contrôle de solvabilité personnel ici !',
        whatsYourPhoneNumber: 'Quel est votre numéro de téléphone ?',
        weNeedThisToVerify: 'Nous avons besoin de cela pour vérifier votre portefeuille.',
    },
    businessInfoStep: {
        businessInfo: 'Informations sur l’entreprise',
        enterTheNameOfYourBusiness: 'Comment s’appelle votre entreprise ?',
        businessName: 'Raison sociale',
        enterYourCompanyTaxIdNumber: 'Quel est le numéro d’identification fiscale de votre entreprise ?',
        taxIDNumber: 'Numéro d’identification fiscale',
        taxIDNumberPlaceholder: '9 chiffres',
        enterYourCompanyWebsite: 'Quel est le site web de votre entreprise ?',
        companyWebsite: 'Site web de l’entreprise',
        enterYourCompanyPhoneNumber: 'Quel est le numéro de téléphone de votre entreprise ?',
        enterYourCompanyAddress: 'Quelle est l’adresse de votre entreprise ?',
        selectYourCompanyType: 'Quel type d’entreprise est-ce ?',
        companyType: 'Type d’entreprise',
        incorporationType: {
            LLC: 'SARL',
            CORPORATION: 'Société',
            PARTNERSHIP: 'Partenariat',
            COOPERATIVE: 'Coopérative',
            SOLE_PROPRIETORSHIP: 'Entreprise individuelle',
            OTHER: 'Autre',
        },
        selectYourCompanyIncorporationDate: 'Quelle est la date de création de votre entreprise ?',
        incorporationDate: 'Date de constitution',
        incorporationDatePlaceholder: 'Date de début (aaaa-mm-jj)',
        incorporationState: 'État de constitution',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: 'Dans quel État votre société a-t-elle été constituée ?',
        letsDoubleCheck: 'Vérifions une seconde fois que tout est correct.',
        companyAddress: 'Adresse de l’entreprise',
        listOfRestrictedBusinesses: 'liste d’activités commerciales restreintes',
        confirmCompanyIsNot: 'Je confirme que cette entreprise ne figure pas sur la',
        businessInfoTitle: 'Informations professionnelles',
        legalBusinessName: 'Raison sociale',
        whatsTheBusinessName: 'Quel est le nom de l’entreprise ?',
        whatsTheBusinessAddress: 'Quelle est l’adresse professionnelle ?',
        whatsTheBusinessContactInformation: 'Quelles sont les coordonnées professionnelles ?',
        whatsTheBusinessRegistrationNumber: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return 'Quel est le numéro d’immatriculation de l’entreprise (CRN) ?';
                default:
                    return 'Quel est le numéro d’immatriculation de l’entreprise ?';
            }
        },
        whatsTheBusinessTaxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'Quel est le numéro d’identification employeur (EIN) ?';
                case CONST.COUNTRY.CA:
                    return 'Quel est le numéro d’entreprise (NE) ?';
                case CONST.COUNTRY.GB:
                    return 'Quel est le numéro d’immatriculation à la TVA (VRN) ?';
                case CONST.COUNTRY.AU:
                    return 'Qu’est-ce que le « Australian Business Number » (ABN) ?';
                default:
                    return 'Qu’est-ce que le numéro de TVA intracommunautaire ?';
            }
        },
        whatsThisNumber: 'C’est quoi ce numéro ?',
        whereWasTheBusinessIncorporated: 'Où l’entreprise a-t-elle été constituée ?',
        whatTypeOfBusinessIsIt: 'Quel type d’entreprise est-ce ?',
        whatsTheBusinessAnnualPayment: 'Quel est le volume annuel de paiements de l’entreprise ?',
        whatsYourExpectedAverageReimbursements: 'Quel est votre montant moyen de remboursement prévu ?',
        registrationNumber: 'Numéro d’immatriculation',
        taxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'EIN';
                case CONST.COUNTRY.CA:
                    return 'BN';
                case CONST.COUNTRY.GB:
                    return 'N° de TVA';
                case CONST.COUNTRY.AU:
                    return 'ABN';
                default:
                    return 'TVA UE';
            }
        },
        businessAddress: 'Adresse professionnelle',
        businessType: 'Type d’entreprise',
        incorporation: 'Constitution d’entreprise',
        incorporationCountry: 'Pays d’incorporation',
        incorporationTypeName: 'Type de constitution',
        businessCategory: 'Catégorie professionnelle',
        annualPaymentVolume: 'Volume annuel de paiements',
        annualPaymentVolumeInCurrency: (currencyCode: string) => `Volume annuel des paiements en ${currencyCode}`,
        averageReimbursementAmount: 'Montant moyen de remboursement',
        averageReimbursementAmountInCurrency: (currencyCode: string) => `Montant moyen de remboursement en ${currencyCode}`,
        selectIncorporationType: 'Sélectionner le type de constitution',
        selectBusinessCategory: 'Sélectionner la catégorie professionnelle',
        selectAnnualPaymentVolume: 'Sélectionner le volume annuel de paiements',
        selectIncorporationCountry: 'Sélectionner le pays d’immatriculation',
        selectIncorporationState: 'Sélectionner l’État d’incorporation',
        selectAverageReimbursement: 'Sélectionner le montant moyen de remboursement',
        selectBusinessType: 'Sélectionner le type d’entreprise',
        findIncorporationType: 'Trouver le type d’incorporation',
        findBusinessCategory: 'Rechercher une catégorie professionnelle',
        findAnnualPaymentVolume: 'Trouver le volume de paiement annuel',
        findIncorporationState: 'Trouver l’État d’incorporation',
        findAverageReimbursement: 'Trouver le montant moyen de remboursement',
        findBusinessType: 'Trouver le type d’entreprise',
        error: {
            registrationNumber: 'Veuillez saisir un numéro d’immatriculation valide',
            taxIDEIN: (country: string) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return 'Veuillez fournir un numéro d’identification d’employeur (EIN) valide';
                    case CONST.COUNTRY.CA:
                        return 'Veuillez saisir un numéro d’entreprise (NE) valide';
                    case CONST.COUNTRY.GB:
                        return 'Veuillez fournir un numéro de TVA intracommunautaire (VRN) valide';
                    case CONST.COUNTRY.AU:
                        return 'Veuillez indiquer un numéro d’entreprise australien (ABN) valide';
                    default:
                        return 'Veuillez fournir un numéro de TVA intracommunautaire valide';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName: string) => `Possédez-vous 25 % ou plus de ${companyName} ?`,
        doAnyIndividualOwn25percent: (companyName: string) => `Des personnes détiennent-elles 25 % ou plus de ${companyName} ?`,
        areThereMoreIndividualsWhoOwn25percent: (companyName: string) => `Y a-t-il d’autres personnes qui détiennent 25 % ou plus de ${companyName} ?`,
        regulationRequiresUsToVerifyTheIdentity: 'La réglementation nous oblige à vérifier l’identité de toute personne détenant plus de 25 % de l’entreprise.',
        companyOwner: 'Propriétaire d’entreprise',
        enterLegalFirstAndLastName: 'Quel est le nom légal du responsable ?',
        legalNameSubtitle: 'Veuillez saisir le nom légal complet du responsable tel qu’il apparaît sur sa pièce d’identité.',
        legalFirstName: 'Prénom légal',
        legalLastName: 'Nom de famille légal',
        enterTheDateOfBirthOfTheOwner: 'Quelle est la date de naissance du responsable ?',
        enterTheSSN: 'Quels sont les 4 derniers chiffres du numéro de sécurité sociale du propriétaire ?',
        dontWorry: 'Ne vous inquiétez pas, nous ne faisons aucun contrôle de crédit personnel !',
        enterTheOwnersAddress: 'Quelle est l’adresse du responsable ?',
        letsDoubleCheck: 'Vérifions une dernière fois que tout est correct.',
        legalName: 'Nom légal',
        address: 'Adresse',
        byAddingThisBankAccount: 'En ajoutant ce compte bancaire, vous confirmez que vous avez lu, compris et accepté',
        owners: 'Responsables',
    },
    ownershipInfoStep: {
        ownerInfo: 'Infos sur le responsable',
        businessOwner: 'Propriétaire d’entreprise',
        signerInfo: 'Infos sur le signataire',
        doYouOwn: (companyName: string) => `Possédez-vous 25 % ou plus de ${companyName} ?`,
        doesAnyoneOwn: (companyName: string) => `Des personnes détiennent-elles 25 % ou plus de ${companyName} ?`,
        regulationsRequire: 'La réglementation nous impose de vérifier l’identité de toute personne physique détenant plus de 25 % de l’entreprise.',
        legalFirstName: 'Prénom légal',
        legalLastName: 'Nom de famille légal',
        whatsTheOwnersName: 'Quel est le nom légal du responsable ?',
        whatsYourName: 'Quel est votre nom légal ?',
        whatPercentage: 'Quel pourcentage de l’entreprise appartient au propriétaire ?',
        whatsYoursPercentage: 'Quel pourcentage de l’entreprise possédez-vous ?',
        ownership: 'Propriété',
        whatsTheOwnersDOB: 'Quelle est la date de naissance du responsable ?',
        whatsYourDOB: 'Quelle est votre date de naissance ?',
        whatsTheOwnersAddress: 'Quelle est l’adresse du responsable ?',
        whatsYourAddress: 'Quelle est votre adresse ?',
        whatsTheOwnersSSN: 'Quel est le numéro de sécurité sociale du propriétaire ?',
        whatsYourSSN: 'Quel est votre numéro de sécurité sociale ?',
        whatsYourNationality: 'Quel est votre pays de citoyenneté ?',
        whatsTheOwnersNationality: 'Quel est le pays de citoyenneté du responsable ?',
        countryOfCitizenship: 'Pays de citoyenneté',
        dontWorry: 'Ne vous inquiétez pas, nous ne faisons aucun contrôle de crédit personnel !',
        whyDoWeAsk: 'Pourquoi demandons-nous cela ?',
        letsDoubleCheck: 'Vérifions une dernière fois que tout est correct.',
        legalName: 'Nom légal',
        ownershipPercentage: 'Pourcentage de propriété',
        areThereOther: (companyName: string) => `Y a-t-il d’autres personnes qui détiennent 25 % ou plus de ${companyName} ?`,
        owners: 'Responsables',
        addCertified: 'Ajoutez un organigramme certifié indiquant les bénéficiaires effectifs',
        regulationRequiresChart:
            'La réglementation nous oblige à collecter une copie certifiée du schéma de propriété indiquant chaque personne ou entité qui détient 25 % ou plus de l’entreprise.',
        uploadEntity: 'Téléverser le tableau de structure de propriété de l’entité',
        noteEntity: 'Remarque : le schéma de propriété de l’entité doit être signé par votre comptable, votre conseiller juridique ou être notarié.',
        certified: 'Organigramme certifié de propriété de l’entité',
        selectCountry: 'Sélectionner un pays',
        findCountry: 'Rechercher un pays',
        address: 'Adresse',
        chooseFile: 'Choisir un fichier',
        uploadDocuments: 'Téléverser des documents supplémentaires',
        pleaseUpload:
            'Veuillez téléverser ci-dessous des documents supplémentaires pour nous aider à vérifier votre identité en tant que propriétaire direct ou indirect de 25 % ou plus de l’entité commerciale.',
        acceptedFiles: 'Formats de fichier acceptés : PDF, PNG, JPEG. La taille totale des fichiers pour chaque section ne peut pas dépasser 5 Mo.',
        proofOfBeneficialOwner: 'Preuve du bénéficiaire effectif',
        proofOfBeneficialOwnerDescription:
            'Veuillez fournir une attestation signée et un organigramme émis par un expert-comptable, un notaire ou un avocat, confirmant la détention de 25 % ou plus de l’entreprise. Le document doit être daté de moins de trois mois et inclure le numéro de licence du signataire.',
        proofOfBeneficialOwnerDescriptionCA:
            'Veuillez fournir votre Annexe 50 (Renseignements sur les actionnaires) de votre plus récente déclaration T2 de l’impôt sur le revenu des sociétés, indiquant chaque personne détenant 25 % ou plus de l’entreprise.',
        copyOfID: 'Copie de la pièce d’identité du bénéficiaire effectif',
        copyOfIDDescription: 'Exemples : passeport, permis de conduire, etc.',
        proofOfAddress: 'Justificatif de domicile du bénéficiaire effectif',
        proofOfAddressDescription: 'Exemples : facture de services publics, contrat de location, etc.',
        codiceFiscale: 'Code fiscal/ID fiscal',
        codiceFiscaleDescription:
            'Veuillez téléverser une vidéo d’une visite de site ou d’un appel enregistré avec le signataire autorisé. Le signataire doit indiquer : nom complet, date de naissance, nom de l’entreprise, numéro d’enregistrement, numéro de code fiscal, adresse du siège social, nature de l’activité et objectif du compte.',
    },
    completeVerificationStep: {
        completeVerification: 'Terminer la vérification',
        confirmAgreements: 'Veuillez confirmer les accords ci-dessous.',
        certifyTrueAndAccurate: 'Je certifie que les informations fournies sont exactes et véridiques',
        certifyTrueAndAccurateError: 'Veuillez certifier que les informations sont vraies et exactes',
        isAuthorizedToUseBankAccount: 'Je suis autorisé à utiliser ce compte bancaire professionnel pour des dépenses professionnelles',
        isAuthorizedToUseBankAccountError: 'Vous devez être un responsable habilité, autorisé à utiliser le compte bancaire professionnel',
        termsAndConditions: 'conditions générales',
    },
    connectBankAccountStep: {
        validateYourBankAccount: 'Valider votre compte bancaire',
        validateButtonText: 'Valider',
        validationInputLabel: 'Transaction',
        maxAttemptsReached: 'La validation de ce compte bancaire a été désactivée en raison d’un trop grand nombre de tentatives incorrectes.',
        description: `Sous 1 à 2 jours ouvrés, nous enverrons trois (3) petites transactions sur votre compte bancaire à partir d’un nom semblable à « Expensify, Inc. Validation ».`,
        descriptionCTA: 'Veuillez saisir le montant de chaque transaction dans les champs ci-dessous. Exemple : 1.51.',
        letsChatText: 'On y est presque ! Nous avons besoin de votre aide pour vérifier quelques dernières informations par chat. Prêt(e) ?',
        enable2FATitle: 'Prévenez la fraude, activez l’authentification à deux facteurs (2FA)',
        enable2FAText:
            'Nous accordons une grande importance à votre sécurité. Veuillez configurer l’authentification à deux facteurs (2FA) maintenant pour ajouter une couche de protection supplémentaire à votre compte.',
        secureYourAccount: 'Sécurisez votre compte',
    },
    countryStep: {
        confirmBusinessBank: 'Confirmer la devise et le pays du compte bancaire professionnel',
        confirmCurrency: 'Confirmer la devise et le pays',
        yourBusiness: 'La devise de votre compte bancaire professionnel doit correspondre à la devise de votre espace de travail.',
        youCanChange: 'Vous pouvez modifier la devise de votre espace de travail dans vos',
        findCountry: 'Rechercher un pays',
        selectCountry: 'Sélectionner un pays',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `Ce compte bancaire doit être lié à un espace de travail. Allez dans <a href="${workspaceRoute}">Espaces de travail</a>, sélectionnez votre espace de travail, puis accédez à Flux de travail > Paiements > Ajouter un compte bancaire.`,
        },
    },
    bankInfoStep: {
        whatAreYour: 'Quelles sont les coordonnées de votre compte bancaire professionnel ?',
        letsDoubleCheck: 'Vérifions une dernière fois que tout semble correct.',
        thisBankAccount: 'Ce compte bancaire sera utilisé pour les paiements professionnels dans votre espace de travail',
        accountNumber: 'Numéro de compte',
        accountHolderNameDescription: 'Nom complet du signataire autorisé',
    },
    signerInfoStep: {
        signerInfo: 'Infos sur le signataire',
        areYouDirector: (companyName: string) => `Êtes-vous un directeur chez ${companyName} ?`,
        regulationRequiresUs: 'La réglementation nous oblige à vérifier si le signataire a l’autorité nécessaire pour effectuer cette action au nom de l’entreprise.',
        whatsYourName: 'Quel est votre nom légal',
        fullName: 'Nom légal complet',
        whatsYourJobTitle: 'Quel est votre intitulé de poste ?',
        jobTitle: 'Intitulé du poste',
        whatsYourDOB: 'Quelle est votre date de naissance ?',
        uploadID: 'Téléverser une pièce d’identité et un justificatif de domicile',
        personalAddress: 'Justificatif de domicile personnel (p. ex. facture de services publics)',
        letsDoubleCheck: 'Vérifions une dernière fois que tout est correct.',
        legalName: 'Nom légal',
        proofOf: 'Justificatif de domicile personnel',
        enterOneEmail: (companyName: string) => `Saisissez l’e-mail d’un directeur de ${companyName}`,
        regulationRequiresOneMoreDirector: 'La réglementation exige au moins un autre directeur en tant que signataire.',
        bothSignersMustBeOnIllionReport:
            'Les deux signataires doivent être indiqués comme administrateurs sur le rapport illion de l’entreprise. Il ne peut pas s’agir de n’importe quelles deux personnes de l’entreprise.',
        signerMustBeOnIllionReport: 'Le directeur que vous ajoutez comme signataire doit figurer sur le rapport illion de l’entreprise.',
        hangTight: 'Un instant...',
        enterTwoEmails: (companyName: string) => `Saisissez les adresses e-mail de deux directeurs de ${companyName}`,
        sendReminder: 'Envoyer un rappel',
        chooseFile: 'Choisir un fichier',
        weAreWaiting: 'Nous attendons que d’autres vérifient leur identité en tant que dirigeants de l’entreprise.',
        id: 'Copie de la pièce d’identité',
        proofOfDirectors: 'Justificatif de(s) directeur(s)',
        proofOfDirectorsDescription: 'Exemples : profil d’entreprise Oncorp ou enregistrement d’entreprise.',
        codiceFiscale: 'Code fiscal',
        codiceFiscaleDescription: 'Code fiscal pour les signataires, utilisateurs autorisés et bénéficiaires effectifs.',
        PDSandFSG: 'Documents de divulgation PDS, FSG et TMD',
        PDSandFSGDescription: Str.dedent(`
            Notre partenariat avec Corpay utilise une connexion API pour tirer parti de son vaste réseau de partenaires bancaires internationaux afin d’alimenter les remboursements internationaux dans Expensify. Conformément à la réglementation australienne, nous vous fournissons le Financial Services Guide (FSG), le Product Disclosure Statement (PDS) et le Target Market Determination (TMD) de Corpay.

            Veuillez lire attentivement les documents FSG, PDS et TMD, car ils contiennent tous les détails et des informations importantes sur les produits et services proposés par Corpay. Conservez ces documents pour référence ultérieure.
        `),
        pleaseUpload: 'Veuillez téléverser ci-dessous des documents supplémentaires pour nous aider à vérifier votre identité en tant que dirigeant(e) de l’entreprise.',
        enterSignerInfo: 'Saisir les informations du signataire',
        thisStep: 'Cette étape a été terminée',
        isConnecting: (bankAccountLastFour: string | undefined, currency: string | undefined) =>
            `a ajouté un compte bancaire en ${currency} se terminant par ${bankAccountLastFour}. Saisissez vos informations de signataire en tant que directeur afin que ce compte bancaire puisse être utilisé pour payer les employés.`,
        error: {
            emailsMustBeDifferent: 'Les e-mails doivent être différents',
        },
    },
    agreementsStep: {
        bankStatement: 'Relevé bancaire',
        bankStatementDescription: 'Veuillez fournir un relevé bancaire récent, daté de moins de trois mois, pour le compte bancaire professionnel que vous connectez.',
        agreements: 'Accords',
        pleaseConfirm: 'Veuillez confirmer les accords ci-dessous',
        regulationRequiresUs: 'La réglementation nous oblige à vérifier l’identité de toute personne détenant plus de 25 % de l’entreprise.',
        iAmAuthorized: 'Je suis autorisé à utiliser le compte bancaire professionnel pour les dépenses professionnelles.',
        iCertify: 'Je certifie que les informations fournies sont exactes et véridiques.',
        iAcceptTheTermsAndConditions: `J'accepte les <a href="https://www.corpay.com/cross-border/terms">conditions générales</a>.`,
        iAcceptTheTermsAndConditionsAccessibility: 'J’accepte les conditions générales.',
        accept: 'Accepter et ajouter un compte bancaire',
        iConsentToThePrivacyNotice: 'Je consens à l’<a href="https://www.corpay.com/privacy-policy">avis de confidentialité</a>.',
        iConsentToThePrivacyNoticeAccessibility: 'Je consens à la notice de confidentialité.',
        error: {
            authorized: 'Vous devez être un responsable habilité, autorisé à utiliser le compte bancaire professionnel',
            certify: 'Veuillez certifier que les informations sont vraies et exactes',
            consent: 'Veuillez accepter la notice de confidentialité',
        },
    },
    docusignStep: {
        subheader: 'Formulaire DocuSign',
        pleaseComplete:
            'Veuillez remplir le formulaire d’autorisation ACH avec le lien DocuSign ci-dessous, puis téléverser ici la copie signée afin que nous puissions prélever des fonds directement depuis votre compte bancaire.',
        pleaseCompleteTheBusinessAccount: 'Veuillez remplir la Demande de compte professionnel pour la mise en place d’un prélèvement automatique',
        pleaseCompleteTheDirect:
            'Veuillez compléter l’autorisation de prélèvement automatique en utilisant le lien Docusign ci-dessous, puis téléchargez ici la copie signée afin que nous puissions prélever directement des fonds sur votre compte bancaire.',
        takeMeTo: 'Amener à Docusign',
        uploadAdditional: 'Téléverser des documents supplémentaires',
        pleaseUpload: 'Veuillez téléverser le formulaire DEFT et la page de signature Docusign',
        pleaseUploadTheDirect: 'Veuillez téléverser les accords de prélèvement automatique et la page de signature DocuSign',
    },
    finishStep: {
        letsFinish: 'Terminons dans le chat !',
        thanksFor:
            'Merci pour ces détails. Un agent de support dédié va maintenant examiner vos informations. Nous reviendrons vers vous si nous avons besoin de quoi que ce soit d’autre, mais en attendant, n’hésitez pas à nous contacter si vous avez des questions.',
        iHaveA: 'J’ai une question',
        enable2FA: 'Activer l’authentification à deux facteurs (2FA) pour prévenir la fraude',
        weTake: 'Nous accordons une grande importance à votre sécurité. Veuillez configurer l’authentification à deux facteurs (2FA) maintenant pour ajouter une couche de protection supplémentaire à votre compte.',
        secure: 'Sécurisez votre compte',
    },
    documentsStep: {
        beforeYouGo: 'Avant de continuer, nous avons besoin de certains documents pour vérifier certaines informations',
        subheader: 'Vérification',
        verificationFailed: 'La vérification a échoué, nous aurons donc besoin de documents supplémentaires pour te vérifier ainsi que ton entreprise',
        taxIDVerification: 'Vérification de l’identifiant fiscal',
        taxIDVerificationDescription: Str.dedent(`
            Veuillez téléverser l’un des fichiers suivants :
            • Lettre d’attribution TIN/EIN de l’IRS
            • Confirmation de demande TIN/EIN de l’IRS (indique généralement « Congratulations! The EIN has been successfully assigned »)
            • Lettre d’exonération fiscale de l’IRS indiquant le nom de l’entreprise et l’EIN
        `),
        nameChangeDocument: 'Document de changement de nom',
        nameChangeDocumentDescription:
            'Si le nom de ton entreprise a changé depuis la demande du TIN/EIN, ce document est nécessaire pour vérifier le numéro d’identification fiscale fourni',
        companyAddressVerification: 'Vérification de l’adresse de l’entreprise',
        companyAddressVerificationDescription: Str.dedent(`
            Veuillez téléverser l’un des fichiers suivants :
            • Facture récente de services publics indiquant le nom et l’adresse de l’entreprise
            • Relevé bancaire indiquant le nom et l’adresse de l’entreprise
            • Contrat de location en cours incluant la page de signature avec le nom et l’adresse actuelle de l’entreprise
            • Attestation d’assurance indiquant le nom et l’adresse de l’entreprise
            • Document d’attribution TIN indiquant le nom et l’adresse de l’entreprise
        `),
        userAddressVerification: 'Vérification de l’adresse',
        userAddressVerificationDescription: Str.dedent(`
            Veuillez téléverser l’un des fichiers suivants :
            • Carte d’inscription électorale
            • Permis de conduire
            • Relevé bancaire
            • Facture de services publics
        `),
        userDOBVerification: 'Vérification de la date de naissance',
        userDOBVerificationDescription: 'Veuillez téléverser une pièce d’identité délivrée aux États-Unis',
        finishViaChat: 'Finaliser via le chat',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: 'Un instant',
        explanationLine: 'Nous examinons vos informations. Vous pourrez poursuivre les prochaines étapes sous peu.',
    },
    session: {
        offlineMessageRetry: 'On dirait que vous êtes hors ligne. Veuillez vérifier votre connexion et réessayer.',
    },
    travel: {
        header: 'Réserver un voyage',
        title: 'Voyagez futé',
        subtitle: 'Utilisez Expensify Travel pour obtenir les meilleures offres de voyage et gérer toutes vos dépenses professionnelles en un seul endroit.',
        features: {
            saveMoney: 'Économisez sur vos réservations',
            alerts: 'Recevez des alertes en temps réel si vos projets de voyage changent',
        },
        bookTravel: 'Réserver un voyage',
        bookDemo: 'Planifier une démo',
        bookADemo: 'Réserver une démo',
        toLearnMore: 'pour en savoir plus.',
        termsAndConditions: {
            header: 'Avant de continuer…',
            title: 'Examiner les conditions générales',
            label: 'J’accepte les conditions générales d’utilisation',
            subtitle: `Veuillez accepter les <a href="${CONST.TRAVEL_TERMS_URL}">conditions générales</a> d’Expensify Travel.`,
            error: 'Vous devez accepter les conditions générales d’Expensify Travel pour continuer',
            defaultWorkspaceError:
                'Vous devez définir un espace de travail par défaut pour activer Expensify Travel. Allez dans Paramètres > Espaces de travail > cliquez sur les trois points verticaux à côté d’un espace de travail > Définir comme espace de travail par défaut, puis réessayez !',
        },
        flight: 'Vol',
        flightDetails: {
            passenger: 'Passager',
            layover: (layover: string) => `<muted-text-label>Vous avez une <strong>escale de ${layover}</strong> avant ce vol</muted-text-label>`,
            takeOff: 'Décollage',
            landing: 'Accueil',
            seat: 'Siège',
            class: 'Classe de cabine',
            recordLocator: 'Localisateur de réservation',
            cabinClasses: {
                unknown: 'Inconnu',
                economy: 'Économie',
                premiumEconomy: 'Classe Premium Economy',
                business: 'Professionnel',
                first: 'Premier',
            },
        },
        hotel: 'Hôtel',
        hotelDetails: {
            guest: 'Invité',
            checkIn: 'Enregistrement',
            checkOut: 'Check-out',
            roomType: 'Type de chambre',
            cancellation: 'Politique d’annulation',
            cancellationUntil: 'Annulation gratuite jusqu’au',
            hotelLocalTime: 'heure locale de l’hôtel',
            confirmation: 'Numéro de confirmation',
            cancellationPolicies: {
                unknown: 'Inconnu',
                nonRefundable: 'Non remboursable',
                freeCancellationUntil: 'Annulation gratuite jusqu’au',
                partiallyRefundable: 'Partiellement remboursable',
            },
        },
        car: 'Voiture',
        carDetails: {
            rentalCar: 'Location de voiture',
            pickUp: 'Ramassage',
            dropOff: 'Dépôt',
            driver: 'Conducteur',
            carType: 'Type de véhicule',
            cancellation: 'Politique d’annulation',
            cancellationUntil: 'Annulation gratuite jusqu’au',
            freeCancellation: 'Annulation gratuite',
            confirmation: 'Numéro de confirmation',
        },
        train: 'Rail',
        trainDetails: {
            passenger: 'Passager',
            departs: 'Départ',
            arrives: 'Arrive',
            coachNumber: 'Numéro de voiture',
            seat: 'Siège',
            fareDetails: 'Détails du tarif',
            confirmation: 'Numéro de confirmation',
        },
        viewTrip: 'Voir le voyage',
        modifyTrip: 'Modifier le déplacement',
        tripSupport: 'Assistance voyage',
        tripDetails: 'Détails du voyage',
        viewTripDetails: 'Afficher les détails du voyage',
        trip: 'Voyage',
        trips: 'Voyages',
        tripSummary: 'Résumé du voyage',
        departs: 'Départ',
        errorMessage: 'Un problème est survenu. Veuillez réessayer plus tard.',
        phoneError: (phoneErrorMethodsRoute: string) =>
            `<rbr>Veuillez <a href="${phoneErrorMethodsRoute}">ajouter un e-mail professionnel comme identifiant principal</a> pour réserver un voyage.</rbr>`,
        domainSelector: {
            headline: 'Quel domaine voulez-vous configurer ?',
            title: 'Domaine',
            subtitle: 'Choisissez un domaine pour la configuration d’Expensify Travel.',
            recommended: 'Recommandé',
        },
        workspaceAddress: {headline: 'Quelle est l’adresse de votre entreprise ?'},
        domainPermissionInfo: {
            title: 'Domaine',
            restriction: (domain: string) =>
                `Vous n’avez pas l’autorisation d’activer Expensify Travel pour le domaine <strong>${domain}</strong>. Vous devrez demander à quelqu’un de ce domaine d’activer Travel à la place.`,
            accountantInvitation: `Si vous êtes comptable, envisagez de rejoindre le <a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">programme de comptables ExpensifyApproved!</a> pour activer les déplacements pour ce domaine.`,
        },
        publicDomainError: {
            title: 'Commencez avec Expensify Travel',
            message: `Vous devrez utiliser votre adresse e-mail professionnelle (par ex. nom@entreprise.com) avec Expensify Travel, et non votre adresse e-mail personnelle (par ex. nom@gmail.com).`,
        },
        blockedFeatureModal: {
            title: 'Expensify Travel a été désactivé',
            message: `Votre administrateur a désactivé Expensify Travel. Veuillez suivre la politique de réservation de votre entreprise pour l’organisation de vos déplacements.`,
        },
        verifyCompany: {
            title: 'Nous examinons votre demande...',
            message: `Nous effectuons quelques vérifications de notre côté pour confirmer que votre compte est prêt pour Expensify Travel. Nous revenons vers vous très bientôt !`,
            confirmText: 'Compris',
            conciergeMessage: ({domain}: {domain: string}) => `L’activation des voyages a échoué pour le domaine : ${domain}. Veuillez vérifier et activer les voyages pour ce domaine.`,
        },
        updates: {
            bookingTicketed: (airlineCode: string, origin: string, destination: string, startDate: string, confirmationID = '') =>
                `Votre vol ${airlineCode} (${origin} → ${destination}) du ${startDate} a été réservé. Code de confirmation : ${confirmationID}`,
            ticketVoided: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Votre billet pour le vol ${airlineCode} (${origin} → ${destination}) du ${startDate} a été annulé.`,
            ticketRefunded: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Votre billet pour le vol ${airlineCode} (${origin} → ${destination}) du ${startDate} a été remboursé ou échangé.`,
            flightCancelled: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Votre vol ${airlineCode} (${origin} → ${destination}) du ${startDate}} a été annulé par la compagnie aérienne.`,
            flightScheduleChangePending: (airlineCode: string) => `La compagnie aérienne a proposé une modification d’horaire pour le vol ${airlineCode} ; nous attendons une confirmation.`,
            flightScheduleChangeClosed: (airlineCode: string, startDate?: string) => `Changement d’horaire confirmé : le vol ${airlineCode} part désormais à ${startDate}.`,
            flightUpdated: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Votre vol ${airlineCode} (${origin} → ${destination}) du ${startDate} a été mis à jour.`,
            flightCabinChanged: (airlineCode: string, cabinClass?: string) => `Votre classe de cabine a été mise à jour en ${cabinClass} sur le vol ${airlineCode}.`,
            flightSeatConfirmed: (airlineCode: string) => `Votre attribution de siège sur le vol ${airlineCode} a été confirmée.`,
            flightSeatChanged: (airlineCode: string) => `Votre siège attribué sur le vol ${airlineCode} a été modifié.`,
            flightSeatCancelled: (airlineCode: string) => `Votre siège attribué sur le vol ${airlineCode} a été supprimé.`,
            paymentDeclined: 'Le paiement de votre réservation de vol a échoué. Veuillez réessayer.',
            bookingCancelledByTraveler: (type: string, id = '') => `Vous avez annulé votre réservation de ${type} ${id}.`,
            bookingCancelledByVendor: (type: string, id = '') => `Le fournisseur a annulé votre réservation de ${type} ${id}.`,
            bookingRebooked: (type: string, id = '') => `Votre réservation de ${type} a été à nouveau effectuée. Nouveau numéro de confirmation : ${id}.`,
            bookingUpdated: (type: string) => `Votre réservation de ${type} a été mise à jour. Examinez les nouveaux détails dans l’itinéraire.`,
            railTicketRefund: (origin: string, destination: string, startDate: string) =>
                `Votre billet de train pour ${origin} → ${destination} du ${startDate} a été remboursé. Un avoir sera traité.`,
            railTicketExchange: (origin: string, destination: string, startDate: string) => `Votre billet de train pour ${origin} → ${destination} le ${startDate} a été échangé.`,
            railTicketUpdate: (origin: string, destination: string, startDate: string) => `Votre billet de train pour ${origin} → ${destination} le ${startDate} a été mis à jour.`,
            defaultUpdate: (type: string) => `Votre réservation de ${type} a été mise à jour.`,
            hotelBooked: (hotelName: string, startDate: string) => `Votre réservation d'hôtel à ${hotelName} (arrivée le ${startDate}) a été effectuée.`,
            carBooked: (vendor: string, startDate: string) => `Votre location de voiture ${vendor} (prise en charge le ${startDate}) a été réservée.`,
            railTicketBooked: (origin: string, destination: string, startDate: string) => `Votre billet de train pour ${origin} → ${destination} le ${startDate} a été réservé.`,
            defaultBooked: (type: string) => `Votre réservation de ${type} a été effectuée.`,
        },
        flightTo: 'Vol à destination de',
        trainTo: 'Train pour',
        carRental: 'location de voiture',
        nightIn: 'nuit dans',
        nightsIn: 'nuits à',
        taxID: {
            headline: 'Quel est votre numéro d’identification fiscale d’entreprise ?',
            title: 'Identifiant fiscal',
            subtitle: 'Saisissez l’identifiant fiscal de votre entité légale afin que nous puissions configurer la facturation des déplacements dans votre devise locale.',
            inputLabel: 'Identifiant fiscal de l’entité juridique',
            error: {required: 'Veuillez saisir l’identifiant fiscal de votre entité légale.'},
        },
        nudge: {
            airfareManual:
                'Saviez-vous que vous pouvez réserver vos vols directement dans Expensify tout en continuant à cumuler des miles avec vos programmes de fidélité ? La prochaine fois, évitez la corvée de créer votre dépense manuellement et réservez simplement via <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            airfareCard:
                'Saviez-vous que vous pouvez réserver des vols directement dans Expensify tout en continuant à accumuler des miles avec vos programmes de fidélité ? L’application télécharge également automatiquement les reçus pour vous. La prochaine fois, réservez simplement via <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            hotelManual:
                'Saviez-vous que vous pouvez réserver des séjours à l’hôtel directement dans Expensify tout en continuant à utiliser vos programmes de fidélité hôteliers ? La prochaine fois, évitez la corvée de créer votre dépense manuellement et réservez simplement via <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelCard:
                'Saviez-vous que vous pouvez réserver vos séjours à l’hôtel directement dans Expensify tout en continuant à utiliser vos programmes de fidélité hôteliers ? La prochaine fois, réservez simplement via <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            carManual:
                'Saviez-vous que vous pouvez réserver des locations de voiture directement dans Expensify tout en continuant à utiliser vos programmes de fidélité de location de voiture ? La prochaine fois, évitez la corvée de créer votre dépense manuellement et réservez simplement via <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            carCard:
                'Saviez-vous que vous pouvez réserver des voitures de location directement dans Expensify tout en utilisant vos programmes de fidélité de location de voiture ? La prochaine fois, réservez simplement via <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            railManual:
                'Saviez-vous que vous pouvez réserver des trajets en train directement dans Expensify tout en continuant à utiliser vos programmes de fidélité ferroviaires et vos cartes de réduction ? La prochaine fois, évitez les tracas de créer votre dépense manuellement et réservez simplement via <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            railCard:
                'Saviez-vous que vous pouvez réserver vos trajets en train directement dans Expensify tout en utilisant vos programmes de fidélité et vos cartes de réduction ferroviaires ? Les reçus sont également téléchargés automatiquement pour vous. La prochaine fois, réservez simplement via <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            hotelBlockManual:
                'Saviez-vous que vous pouvez réserver et gérer des voyages de groupe comme celui-ci directement dans Expensify ? Évitez-vous des ennuis la prochaine fois et essayez notre outil <a href="https://help.expensify.com/travel/hubs/event-management/">Événements de voyage</a>.',
            hotelBlockCard:
                'Saviez-vous que vous pouvez réserver et gérer des voyages de groupe comme celui-ci directement dans Expensify ? Évitez-vous des ennuis la prochaine fois et essayez notre outil <a href="https://help.expensify.com/travel/hubs/event-management/">Événements de voyage</a>.',
        },
        defaultWorkspaceTravelDisabled: {
            title: 'Vous ne pouvez pas encore réserver de voyage',
            message:
                'Vous êtes membre d’un espace de travail avec voyage activé, mais ce n’est pas votre espace de travail par défaut. Pour réserver, veuillez activer le voyage sur votre espace de travail par défaut ou définir comme espace de travail par défaut un espace de travail avec voyage activé.',
        },
        approval: {
            status: {outstanding: 'En souffrance', approved: 'Approuvé', rejected: 'Rejeté', canceled: 'Annulé'},
            deadline: {
                softApproval: (time: string) => `Approbation automatique dans ${time}. Annulation gratuite jusqu’à cette heure.`,
                hardApproval: (time: string) => `Annulation automatique dans ${time} si non approuvé.`,
            },
            genericError: 'Impossible de mettre à jour cette réservation. Veuillez réessayer.',
        },
        bookingCount: ({count}: {count: number}) => ({
            one: `${count} réservation`,
            other: `${count} réservations`,
        }),
    },
    workspace: {
        common: {
            card: 'Cartes',
            expensifyCard: 'Carte Expensify',
            companyCards: 'Cartes d’entreprise',
            personalCards: 'Cartes personnelles',
            workflows: 'Workflows',
            workspace: 'Espace de travail',
            findWorkspace: 'Trouver un espace de travail',
            active: 'Actif',
            archived: 'Archivé',
            workspaceStatus: "Statut de l'espace de travail",
            findRoom: 'Trouver un salon',
            emptyRoomsTitle: 'Aucune salle à afficher',
            emptyRoomsSubtitle: 'Les salons de cet espace de travail apparaîtront ici.',
            emptyRoomsArchivedTitle: 'Ces salons sont archivés',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">Désarchivez cet espace de travail</a> pour les utiliser à nouveau.</centered-text></muted-text>`,
            edit: 'Modifier l’espace de travail',
            enabled: 'Activé',
            disabled: 'Désactivé',
            everyone: 'Tout le monde',
            delete: 'Supprimer l’espace de travail',
            settings: 'Paramètres',
            categories: 'Catégories',
            vendors: 'Fournisseurs',
            noVendorsFound: 'Aucun fournisseur trouvé',
            tags: 'Tags',
            customField1: 'Champ personnalisé 1',
            customField2: 'Champ personnalisé 2',
            customFieldHint: 'Ajoutez un codage personnalisé qui s’applique à toutes les dépenses de ce membre.',
            reports: 'Notes de frais',
            reportFields: 'Champs de note de frais',
            invoiceFields: 'Champs de facture',
            reportTitle: 'Titre de la note de frais',
            reportField: 'Champ de note de frais',
            taxes: 'Taxes',
            bills: 'Factures',
            invoices: 'Factures',
            perDiem: 'Indemnité journalière',
            travel: 'Déplacements',
            members: 'Membres',
            accounting: 'Comptabilité',
            mcp: 'MCP',
            receiptPartners: 'Partenaires de reçus',
            rules: 'Règles',
            displayedAs: 'Affiché comme',
            plan: 'Forfait',
            profile: 'Aperçu',
            bankAccount: 'Compte bancaire',
            testTransactions: 'Transactions de test',
            issueAndManageCards: 'Émettre et gérer des cartes',
            reconcileCards: 'Rapprocher les cartes',
            selectAll: 'Tout sélectionner',
            selected: () => ({
                one: '1 sélectionné',
                other: (count: number) => `${count} sélectionné(s)`,
            }),
            settlementFrequency: 'Fréquence de règlement',
            setAsDefault: 'Définir comme espace de travail par défaut',
            defaultNote: `Les reçus envoyés à ${CONST.EMAIL.RECEIPTS} apparaîtront dans cet espace de travail.`,
            archive: 'Archiver l’espace de travail',
            archiveConfirmation: 'Voulez-vous vraiment archiver cet espace de travail ?',
            archiveWithThirdPartyCardsConfirmation:
                'Voulez-vous vraiment archiver cet espace de travail ? Cela désassignera toutes les cartes de crédit des utilisateurs et supprimera définitivement toutes les dépenses de carte non soumises.',
            archiveWithExpensifyCardsConfirmation:
                'Voulez-vous vraiment archiver cet espace de travail ? Cela fixera toutes les limites des Expensify Card à 0 $ et refusera automatiquement toute nouvelle tentative d’achat.',
            unarchive: 'Désarchiver',
            unarchiveWorkspace: 'Désarchiver l’espace de travail',
            unarchiveConfirmation: 'Voulez-vous vraiment désarchiver cet espace de travail ?',
            deleteWorkspaceTitle: (workspaceName: string) => `Supprimer ${workspaceName} ?`,
            deleteConfirmation: 'Voulez-vous vraiment supprimer cet espace de travail ?',
            deleteWithCardsConfirmation: 'Voulez-vous vraiment supprimer cet espace de travail ? Cela supprimera tous les flux de cartes et les cartes assignées.',
            deleteOpenExpensifyCardsError: 'Votre entreprise a encore des Cartes Expensify. Veuillez <concierge-link>contacter Concierge</concierge-link> pour les supprimer.',
            deleteTravelBillingError: 'Votre entreprise a toujours la facturation de voyages consolidée activée.',
            outstandingBalanceWarning:
                'Vous avez un solde impayé qui doit être réglé avant de supprimer votre dernier espace de travail. Veuillez accéder à vos paramètres d’abonnement pour résoudre le paiement.',
            settleBalance: 'Aller à l’abonnement',
            unavailable: 'Espace de travail indisponible',
            memberNotFound: 'Membre introuvable. Pour inviter un nouveau membre dans l’espace de travail, veuillez utiliser le bouton d’invitation ci-dessus.',
            notAuthorized: `Vous n’avez pas accès à cette page. Si vous essayez de rejoindre cet espace de travail, demandez simplement au responsable de l’espace de travail de vous ajouter en tant que membre. Autre chose ? Contactez ${CONST.EMAIL.CONCIERGE}.`,
            goToWorkspace: 'Aller à l’espace de travail',
            duplicateWorkspace: 'Dupliquer l’espace de travail',
            duplicateWorkspacePrefix: 'Dupliquer',
            goToWorkspaces: 'Aller aux espaces de travail',
            clearFilter: 'Effacer le filtre',
            workspaceName: 'Nom de l’espace de travail',
            workspaceOwner: 'Responsable',
            workspaceType: 'Type d’espace de travail',
            workspaceAvatar: "Avatar de l'espace de travail",
            keepMeAsAdmin: 'Me garder comme administrateur',
            clientID: 'ID client',
            clientIDInputHint: "Entrez l'identifiant unique du client",
            mustBeOnlineToViewMembers: 'Vous devez être en ligne pour voir les membres de cet espace de travail.',
            moreFeatures: 'Plus de fonctionnalités',
            requested: 'Demandé',
            distanceRates: 'Taux de distance',
            defaultDescription: 'Un seul endroit pour tous vos reçus et dépenses.',
            descriptionHint: 'Partager des informations sur cet espace de travail avec tous les membres.',
            welcomeNote: 'Veuillez utiliser Expensify pour soumettre vos reçus en vue de leur remboursement, merci !',
            invitedYouToWorkspace: (inviterName: string, workspaceName: string) => `# ${inviterName} vous a invité à ${workspaceName}`,
            subscription: 'Abonnement',
            markAsEntered: 'Marquer comme saisi manuellement',
            markAsExported: 'Marquer comme exporté',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}) => `Exporter vers ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: 'Vérifions une seconde fois que tout est correct.',
            lineItemLevel: 'Niveau poste de ligne',
            reportLevel: 'Niveau de la note de frais',
            topLevel: 'Niveau supérieur',
            appliedOnExport: 'Non importé dans Expensify, appliqué à l’export',
            shareNote: {
                header: 'Partagez votre espace de travail avec d’autres membres',
                content: (adminsRoomLink: string) =>
                    `Partagez ce code QR ou copiez le lien ci-dessous pour permettre aux membres de demander facilement l’accès à votre espace de travail. Toutes les demandes pour rejoindre l’espace de travail apparaîtront dans le salon <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a> pour votre examen.`,
            },
            connectTo: (connectionName: AllConnectionName) => `Se connecter à ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            createNewConnection: 'Créer une nouvelle connexion',
            reuseExistingConnection: 'Réutiliser la connexion existante',
            existingConnections: 'Connexions existantes',
            existingConnectionsDescription: (connectionName: AllConnectionName) =>
                `Puisque vous vous êtes déjà connecté à ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}, vous pouvez choisir de réutiliser une connexion existante ou d’en créer une nouvelle.`,
            lastSyncDate: (connectionName: string, formattedDate: string) => `${connectionName} - Dernière synchronisation le ${formattedDate}`,
            authenticationError: (connectionName: string) => `Impossible de se connecter à ${connectionName} en raison d’une erreur d’authentification.`,
            learnMore: 'En savoir plus',
            memberAlternateText: 'Soumettre et approuver des notes de frais.',
            adminAlternateText: 'Gérer les notes de frais et les paramètres de l’espace de travail.',
            auditorAlternateText: 'Afficher et commenter les notes de frais.',
            guestAlternateText: 'Soumettre des notes de frais avec une visibilité limitée.',
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return 'Administrateur de l’espace de travail';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return 'Auditeur';
                    case CONST.POLICY.ROLE.GUEST:
                        return 'Invité';
                    case CONST.POLICY.ROLE.EDITOR:
                        return 'Éditeur';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return 'Administrateur de carte';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return 'Administrateur des personnes';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return 'Administrateur des paiements';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return 'Approbation uniquement';
                    case CONST.POLICY.ROLE.USER:
                        return 'Membre';
                    default:
                        return 'Membre';
                }
            },
            frequency: {
                manual: 'Manuellement',
                instant: 'Instantané',
                immediate: 'Quotidien',
                trip: 'Par déplacement',
                weekly: 'Hebdomadaire',
                semimonthly: 'Deux fois par mois',
                monthly: 'Mensuel',
            },
            planType: 'Type de forfait',
            youCantDowngradeInvoicing:
                'Vous ne pouvez pas rétrograder votre forfait avec un abonnement facturé. Pour discuter ou apporter des modifications à votre abonnement, contactez votre chargé de compte ou Concierge pour obtenir de l’aide.',
            defaultCategory: 'Catégorie par défaut',
            viewTransactions: 'Afficher les transactions',
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: 'Direct',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: 'Aucun',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: 'Indirect',
            },
            budgetFrequency: {monthly: 'mensuel', yearly: 'annuel'},
            budgetFrequencyUnit: {monthly: 'mois', yearly: 'année'},
            budgetTypeForNotificationMessage: {tag: 'tag', category: 'catégorie'},
            policyExpenseChatName: (displayName: string) => `Dépenses de ${displayName}`,
            deepDiveExpensifyCard: `<muted-text-label>Les transactions de la Carte Expensify seront automatiquement exportées vers un « compte de passif Carte Expensify » créé avec <a href="${CONST.DEEP_DIVE_EXPENSIFY_CARD}">notre intégration</a>.</muted-text-label>`,
            travelBilling: 'Exporter les dépenses de facturation de voyage consolidée en tant que',
            travelBillingVendor: 'Fournisseur de voyages',
            travelBillingPayableAccount: 'Compte fournisseur déplacements',
            hr: 'RH',
            recruiting: 'Recrutement',
            rooms: 'Salons',
            findDomain: 'Trouver un domaine',
            cardAdminAlternateText: 'Gérer les cartes de l’espace de travail.',
            peopleAdminAlternateText: 'Gérez les membres et les workflows d’approbation.',
            paymentsAdminAlternateText: 'Gérer les paiements de workflow.',
            approveOnlyAlternateText: 'Approuver uniquement les rapports.',
            readOnlyActionTitle: 'Pas si vite...',
            readOnlyActionPrompt: 'Votre rôle dans cet espace de travail peut afficher ces paramètres, mais ne peut pas les modifier.',
            noAccessActionPrompt: 'Votre rôle dans l’espace de travail n’a pas accès à ces paramètres. Demandez à un administrateur si vous en avez besoin.',
            connections: 'Connexions',
            newRoles: 'Nouveaux rôles',
            adminRoles: 'Rôles d’administrateur',
            otherRoles: 'Autres rôles',
            roleSelectorDescription: `Assignez un rôle pour gérer les autorisations d’espace de travail d’un membre. <a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">Comparer les rôles d’espace de travail</a>.`,
            roleSelectorFeedback: 'Vous ne voyez pas le rôle dont vous avez besoin ?',
            roleSelectorFeedbackLink: 'Faites-le nous savoir',
        },
        createdForClient: {
            title: 'Vous avez créé un espace de travail pour votre client !',
            description: "Excellente nouvelle 🎉. Contactez-nous si votre client a besoin d'aide pour la configuration.",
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
                [CONST.TAB.CONNECTIONS.ALL]: 'Tous',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: 'Comptabilité',
                [CONST.TAB.CONNECTIONS.PEOPLE]: 'RH & Personnel',
                [CONST.TAB.CONNECTIONS.RECRUITING]: 'Recrutement',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: 'Reçus',
                [CONST.TAB.CONNECTIONS.AI]: 'IA et MCP',
            },
            findConnections: 'Trouver des connexions',
            configure: 'Configurer',
            fix: 'Corriger',
            active: 'Actif',
            broken: 'Cassé',
            brokenConnection: 'Synchronisation impossible en raison d’une connexion interrompue',
            replaceConnectionTitle: 'Remplacer la connexion ?',
            offer: 'Offre',
            replaceConnectionPrompt: (connectionName: string) => `Cela supprimera votre connexion ${connectionName} actuelle.`,
            hrisListing: (providerName: string) => `${providerName} (SIRH)`,
            atsListing: (providerName: string) => `${providerName} (ATS)`,
            suggestIntegration: 'Vous ne voyez pas la vôtre ? Suggérez une intégration, nous allons l’examiner.',
            noResultsPrompt: '<muted-text><centered-text>Veuillez modifier votre recherche ou <a href="#">suggérer une intégration</a>.</centered-text></muted-text>',
            allConnectedTitle: 'Vous êtes entièrement connecté',
            allConnectedPrompt: '<muted-text><centered-text>Tout est déjà connecté ici. Vous pouvez aussi <a href="#">suggérer une intégration</a>.</centered-text></muted-text>',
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
                    organizationName ? `Connecté à ${organizationName}` : 'Automatisez les dépenses de voyage et de livraison de repas dans l’ensemble de votre organisation.',
                sendInvites: 'Envoyer des invitations',
                sendInvitesDescription:
                    'Ces membres de l’espace de travail n’ont pas encore de compte Uber for Business. Désélectionnez les membres que vous ne souhaitez pas inviter pour le moment.',
                confirmInvite: 'Confirmer l’invitation',
                manageInvites: 'Gérer les invitations',
                confirm: 'Confirmer',
                allSet: 'Tout est prêt',
                readyToRoll: 'Vous êtes prêt à démarrer',
                takeBusinessRideMessage: 'Faites un trajet professionnel et vos reçus Uber seront importés dans Expensify. En route !',
                all: 'Tout',
                linked: 'Lié',
                outstanding: 'En attente',
                status: {
                    resend: 'Renvoyer',
                    invite: 'Inviter',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: 'Lié',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: 'En attente',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: 'Suspendu',
                },
                centralBillingAccount: 'Compte de facturation centralisé',
                centralBillingDescription: 'Choisissez où importer tous les reçus Uber.',
                invitationFailure: 'Échec de l’invitation du membre à Uber for Business',
                autoInvite: 'Inviter de nouveaux membres de l’espace de travail à Uber for Business',
                autoRemove: 'Désactiver les membres d’espace de travail supprimés d’Uber for Business',
                emptyContent: {
                    title: 'Aucune invitation en attente',
                    subtitle: 'Hourra ! Nous avons cherché partout et n’avons trouvé aucune invitation en attente.',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>Définissez des taux de per diem pour contrôler les dépenses quotidiennes des employés. <a href="${CONST.DEEP_DIVE_PER_DIEM}">En savoir plus</a>.</muted-text>`,
            amount: 'Montant',
            deleteRates: () => ({
                one: 'Supprimer le taux',
                other: 'Supprimer les taux',
            }),
            deletePerDiemRate: 'Supprimer le taux de per diem',
            deleteRatesError: 'Nous n’avons pas pu supprimer vos taux de per diem. Veuillez réessayer.',
            findPerDiemRate: 'Trouver le taux de per diem',
            areYouSureDelete: () => ({
                one: 'Voulez-vous vraiment supprimer ce taux ?',
                other: 'Êtes-vous sûr de vouloir supprimer ces taux ?',
            }),
            emptyList: {
                title: 'Indemnité journalière',
                subtitle: 'Définissez des taux de per diem pour contrôler les dépenses quotidiennes des employés. Importez des taux depuis une feuille de calcul pour commencer.',
            },
            requestEmptyList: {
                title: 'Aucun taux de per diem pour le moment',
                subtitle: (workspaceName?: string) =>
                    workspaceName
                        ? `${workspaceName} n’a aucun taux de per diem. Demandez à un administrateur d’en ajouter.`
                        : 'Cet espace de travail n’a aucun taux de per diem. Demandez à un administrateur d’en ajouter.',
                adminSubtitle: 'Ajoutez des taux de per diem pour organiser vos dépenses.',
            },
            importPerDiemRates: 'Importer des taux de per diem',
            editPerDiemRate: 'Modifier le taux de per diem',
            editPerDiemRates: 'Modifier les taux de per diem',
            editDestinationSubtitle: (destination: string) => `La mise à jour de cette destination la modifiera pour tous les sous-taux de per diem ${destination}.`,
            editCurrencySubtitle: (destination: string) => `La mise à jour de cette devise la modifiera pour tous les sous-taux de per diem de ${destination}.`,
            missingPerDiemUnit: 'Le per diem n’est pas configuré correctement sur cet espace de travail. Veuillez contacter Concierge pour obtenir de l’aide.',
        },
        qbd: {
            exportOutOfPocketExpensesDescription: 'Définissez comment les dépenses hors poche sont exportées vers QuickBooks Desktop.',
            exportOutOfPocketExpensesCheckToggle: 'Marquer les chèques comme « imprimer plus tard »',
            exportDescription: 'Configurez comment les données Expensify sont exportées vers QuickBooks Desktop.',
            date: 'Date d’exportation',
            exportInvoices: 'Exporter les factures vers',
            exportExpensifyCard: 'Exporter les transactions de Carte Expensify en tant que',
            account: 'Compte',
            accountDescription: 'Choisissez où comptabiliser les écritures de journal.',
            accountsPayable: 'Comptes fournisseurs',
            accountsPayableDescription: 'Choisissez où créer les factures fournisseur.',
            bankAccount: 'Compte bancaire',
            notConfigured: 'Non configuré',
            bankAccountDescription: 'Choisissez d’où envoyer les chèques.',
            creditCardAccount: 'Compte de carte de crédit',
            exportDate: {
                label: 'Date d’exportation',
                description: 'Utiliser cette date lors de l’exportation des notes de frais vers QuickBooks Desktop.',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date de la dernière dépense',
                        description: 'Date de la dépense la plus récente sur la note de frais.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Date d’exportation',
                        description: 'Date d’export de la note de frais vers QuickBooks Desktop.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Date de soumission',
                        description: 'Date à laquelle la note de frais a été soumise pour approbation.',
                    },
                },
            },
            exportCheckDescription: 'Nous créerons un chèque détaillé pour chaque note de frais Expensify et l’enverrons depuis le compte bancaire ci-dessous.',
            exportJournalEntryDescription: 'Nous créerons une écriture comptable détaillée pour chaque note de frais Expensify et la comptabiliserons sur le compte ci-dessous.',
            exportVendorBillDescription:
                'Nous créerons une facture fournisseur détaillée pour chaque note de frais Expensify et l’ajouterons au compte ci-dessous. Si cette période est clôturée, nous comptabiliserons au 1er jour de la prochaine période ouverte.',
            outOfPocketTaxEnabledDescription:
                'QuickBooks Desktop ne prend pas en charge les taxes sur les exports d’écritures de journal. Comme vous avez activé les taxes sur votre espace de travail, cette option d’exportation n’est pas disponible.',
            outOfPocketTaxEnabledError: 'Les écritures comptables ne sont pas disponibles lorsque les taxes sont activées. Veuillez choisir une autre option d’export.',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Carte de crédit',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Facture fournisseur',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Écriture comptable',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Vérifier',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]:
                    'Nous créerons un chèque détaillé pour chaque note de frais Expensify et l’enverrons depuis le compte bancaire ci-dessous.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    'Nous ferons automatiquement correspondre le nom du commerçant sur la transaction par carte de crédit aux fournisseurs correspondants dans QuickBooks. S’il n’existe aucun fournisseur, nous créerons un fournisseur « Dépenses carte de crédit diverses » pour l’association.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Nous créerons une facture fournisseur détaillée pour chaque note de frais Expensify avec la date de la dernière dépense, et nous l’ajouterons au compte ci-dessous. Si cette période est clôturée, nous comptabiliserons au 1er jour de la prochaine période ouverte.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Choisissez où exporter les transactions par carte de crédit.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]:
                    'Choisissez un fournisseur à appliquer à toutes les transactions par carte de crédit.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: 'Choisissez d’où envoyer les chèques.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Les factures fournisseurs ne sont pas disponibles lorsque les emplacements sont activés. Veuillez choisir une autre option d’export.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]:
                    'Les chèques ne sont pas disponibles lorsque les emplacements sont activés. Veuillez choisir une autre option d’export.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Les écritures comptables ne sont pas disponibles lorsque les taxes sont activées. Veuillez choisir une autre option d’export.',
            },
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: 'Ajoutez le compte dans QuickBooks Desktop et synchronisez à nouveau la connexion',
            qbdSetup: 'Configuration de QuickBooks Desktop',
            requiredSetupDevice: {
                title: 'Connexion impossible depuis cet appareil',
                body1: 'Vous devrez configurer cette connexion depuis l’ordinateur qui héberge votre fichier de société QuickBooks Desktop.',
                body2: "Une fois que vous serez connecté, vous pourrez synchroniser et exporter depuis n'importe où.",
            },
            setupPage: {
                title: 'Ouvrir ce lien pour se connecter',
                body: 'Pour terminer la configuration, ouvrez le lien suivant sur l’ordinateur où QuickBooks Desktop est en cours d’exécution.',
                setupErrorTitle: 'Un problème est survenu',
                setupErrorBody: (conciergeLink: string) =>
                    `<muted-text><centered-text>La connexion à QuickBooks Desktop ne fonctionne pas pour le moment. Veuillez réessayer plus tard ou <a href="${conciergeLink}">contacter Concierge</a> si le problème persiste.</centered-text></muted-text>`,
            },
            importDescription: 'Choisissez les configurations de codage à importer de QuickBooks Desktop vers Expensify.',
            classes: 'Cours',
            items: 'Éléments',
            customers: 'Clients/projets',
            exportCompanyCardsDescription: 'Définissez la façon dont les achats par carte d’entreprise sont exportés vers QuickBooks Desktop.',
            defaultVendorDescription: 'Définissez un fournisseur par défaut qui s’appliquera à toutes les transactions par carte de crédit lors de l’exportation.',
            accountsDescription: 'Votre plan comptable QuickBooks Desktop sera importé dans Expensify en tant que catégories.',
            accountsSwitchTitle: 'Choisissez d’importer les nouveaux comptes en tant que catégories activées ou désactivées.',
            accountsSwitchDescription: 'Les catégories activées seront disponibles pour que les membres puissent les sélectionner lors de la création de leurs dépenses.',
            classesDescription: 'Choisissez comment gérer les classes QuickBooks Desktop dans Expensify.',
            tagsDisplayedAsDescription: 'Niveau par poste',
            reportFieldsDisplayedAsDescription: 'Niveau de la note de frais',
            customersDescription: 'Choisissez comment gérer les clients/projets QuickBooks Desktop dans Expensify.',
            advancedConfig: {
                autoSyncDescription: 'Expensify se synchronisera automatiquement avec QuickBooks Desktop chaque jour.',
                createEntities: 'Créer automatiquement les entités',
                createEntitiesDescription: "Expensify créera automatiquement des fournisseurs dans QuickBooks Desktop s'ils n'existent pas déjà.",
                fxExpenseAccount: 'Compte de frais de conversion de devise',
                fxExpenseAccountDescription:
                    'Lorsque votre entreprise prend en charge les frais de conversion de devise pour un remboursement payé à l’étranger, nous l’ajouterons à l’export comme une ligne supplémentaire imputée à ce compte.',
            },
            itemsDescription: 'Choisissez comment gérer les éléments QuickBooks Desktop dans Expensify.',
            accountingMethods: {
                label: 'Quand exporter',
                description: 'Choisissez quand exporter les dépenses :',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’exercice',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses remboursables seront exportées une fois l’approbation finale obtenue',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses payées de votre poche seront exportées une fois remboursées',
                },
            },
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans QuickBooks Desktop et synchroniser à nouveau la connexion',
        },
        qbo: {
            connectedTo: 'Connecté à',
            entity: 'Entité',
            entitySelectDescription: 'Sélectionnez l’entité à synchroniser avec cet espace de travail.',
            connectNewEntity: 'Connecter une nouvelle entité',
            importDescription: (integrationName = 'QuickBooks Online') => `Choisissez les configurations de codage à importer de ${integrationName} vers Expensify.`,
            classes: 'Cours',
            locations: 'Lieux',
            customers: 'Clients/projets',
            items: 'Articles',
            accountsDescription: (integrationName = 'QuickBooks Online') => `Votre plan comptable ${integrationName} sera importé dans Expensify en tant que catégories.`,
            accountsSwitchTitle: 'Choisissez d’importer les nouveaux comptes en tant que catégories activées ou désactivées.',
            accountsSwitchDescription: 'Les catégories activées seront disponibles pour que les membres puissent les sélectionner lors de la création de leurs dépenses.',
            classesDescription: (integrationName = 'QuickBooks Online') => `Choisissez comment gérer les classes ${integrationName} dans Expensify.`,
            customersDescription: (integrationName = 'QuickBooks Online') => `Choisissez comment gérer les clients/projets ${integrationName} dans Expensify.`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `Choisissez comment gérer les emplacements ${integrationName} dans Expensify.`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `Choisissez comment gérer les articles ${integrationName} dans Expensify.`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `Choisissez comment traiter les taxes ${integrationName} dans Expensify.`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} ne prend pas en charge les emplacements au niveau de la ligne pour les chèques ou les factures fournisseur. Si vous souhaitez disposer d’emplacements au niveau de la ligne, assurez-vous d’utiliser les écritures de journal et les dépenses par carte de crédit/débit.`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') =>
                `${integrationName} ne prend pas en charge les taxes sur les écritures comptables. Veuillez modifier votre option d’export en facture fournisseur ou chèque.`,
            exportDescription: (integrationName = 'QuickBooks Online') => `Configurer l’exportation des données Expensify vers ${integrationName}.`,
            date: 'Date d’exportation',
            exportInvoices: 'Exporter les factures vers',
            exportExpensifyCard: 'Exporter les transactions de Carte Expensify en tant que',
            exportDate: {
                label: 'Date d’exportation',
                description: (integrationName = 'QuickBooks Online') => `Utiliser cette date lors de l’export des notes de frais vers ${integrationName}.`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date de la dernière dépense',
                        description: 'Date de la dépense la plus récente sur la note de frais.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Date d’exportation',
                        description: (integrationName = 'QuickBooks Online') => `Date à laquelle la note de frais a été exportée vers ${integrationName}.`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Date de soumission',
                        description: 'Date à laquelle la note de frais a été soumise pour approbation.',
                    },
                },
            },
            receivable: 'Comptes clients',
            archive: 'Archive des comptes clients',
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `Utiliser ce compte lors de l’exportation des factures vers ${integrationName}.`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `Définissez comment les achats par carte d’entreprise sont exportés vers ${integrationName}.`,
            vendor: 'Fournisseur',
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `Définissez comment les dépenses hors poche sont exportées vers ${integrationName}.`,
            exportCheckDescription: 'Nous créerons un chèque détaillé pour chaque note de frais Expensify et l’enverrons depuis le compte bancaire ci-dessous.',
            exportJournalEntryDescription: 'Nous créerons une écriture comptable détaillée pour chaque note de frais Expensify et la comptabiliserons sur le compte ci-dessous.',
            exportVendorBillDescription:
                'Nous créerons une facture fournisseur détaillée pour chaque note de frais Expensify et l’ajouterons au compte ci-dessous. Si cette période est clôturée, nous comptabiliserons au 1er jour de la prochaine période ouverte.',
            account: 'Compte',
            accountDescription: 'Choisissez où comptabiliser les écritures de journal.',
            accountsPayable: 'Comptes fournisseurs',
            accountsPayableDescription: 'Choisissez où créer les factures fournisseur.',
            bankAccount: 'Compte bancaire',
            notConfigured: 'Non configuré',
            bankAccountDescription: 'Choisissez d’où envoyer les chèques.',
            creditCardAccount: 'Compte de carte de crédit',
            travelBillingDescription: (integrationName = 'QuickBooks Online') =>
                `Les frais de voyage seront exportés comme des débits de carte de crédit vers le compte ${integrationName} indiqué ci-dessous.`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} ne prend pas en charge les emplacements dans les exports de factures fournisseur lorsque les emplacements sont importés en tant que tags. Comme vous avez des emplacements importés en tant que tags dans votre espace de travail, cette option d’export n’est pas disponible.`,
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} ne prend pas en charge les taxes sur les exportations d’écritures comptables. Comme les taxes sont activées sur votre espace de travail, cette option d’exportation n’est pas disponible.`,
            outOfPocketTaxEnabledError: 'Les écritures comptables ne sont pas disponibles lorsque les taxes sont activées. Veuillez choisir une autre option d’export.',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `Expensify se synchronisera automatiquement avec ${integrationName} chaque jour.`,
                inviteEmployees: 'Inviter des employés',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') =>
                    `Importer les fiches des employés ${integrationName} et inviter les employés dans cet espace de travail.`,
                createEntities: 'Créer automatiquement les entités',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') =>
                    `Expensify créera automatiquement les fournisseurs dans ${integrationName} s’ils n’existent pas encore, et créera automatiquement les clients lors de l’exportation des factures.`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') =>
                    `Chaque fois qu’une note de frais est payée via Expensify ACH, le paiement de facture correspondant sera créé dans le compte ${integrationName} ci-dessous.`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `Compte de paiement de facture ${integrationName}`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `Compte de recouvrement des factures ${integrationName}`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') =>
                    `Choisissez l’endroit depuis lequel payer les factures et nous créerons le paiement dans ${integrationName}.`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') =>
                    `Choisissez où recevoir les paiements de factures et nous créerons le paiement dans ${integrationName}.`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `Compte de frais de conversion de devise ${integrationName}`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') =>
                    `Lorsque votre entreprise prend en charge les frais de conversion de devise pour un paiement effectué à l’étranger, nous comptabiliserons ces frais sur ce compte dans ${integrationName} sous forme d’écriture de journal.`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Nous associerons automatiquement le nom du commerçant sur la transaction par carte de débit à tous les fournisseurs correspondants dans ${integrationName}. Si aucun fournisseur n’existe, nous créerons un fournisseur « Debit Card Misc. » pour l’association.`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Nous ferons automatiquement correspondre le nom du commerçant sur la transaction par carte de crédit aux fournisseurs correspondants dans ${integrationName}. S’il n’existe aucun fournisseur, nous créerons un fournisseur « Dépenses carte de crédit diverses » pour l’association.`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: 'Carte de débit',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Carte de crédit',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Facture fournisseur',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Écriture comptable',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Vérifier',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Nous créerons une facture fournisseur détaillée pour chaque note de frais Expensify avec la date de la dernière dépense, et nous l’ajouterons au compte ci-dessous. Si cette période est clôturée, nous comptabiliserons au 1er jour de la prochaine période ouverte.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: 'Choisissez où exporter les transactions de carte de débit.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Choisissez où exporter les transactions par carte de crédit.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Choisissez un fournisseur à appliquer à toutes les transactions par carte de crédit.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Les factures fournisseurs ne sont pas disponibles lorsque les emplacements sont activés. Veuillez choisir une autre option d’export.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]:
                    'Les chèques ne sont pas disponibles lorsque les emplacements sont activés. Veuillez choisir une autre option d’export.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Les écritures comptables ne sont pas disponibles lorsque les taxes sont activées. Veuillez choisir une autre option d’export.',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Choisissez un compte valide pour l’exportation de la facture fournisseur',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Choisissez un compte valide pour l’exportation de l’écriture comptable',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Choisissez un compte valide pour l’exportation de chèques',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `Pour utiliser l’exportation des factures fournisseur, configurez un compte fournisseur dans ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') =>
                    `Pour utiliser l’export des écritures de journal, configurez un compte de journal dans ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') =>
                    `Pour utiliser l’exportation de chèques, configurez un compte bancaire dans ${integrationName}`,
            },
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `Ajoutez le compte dans ${integrationName} et synchronisez à nouveau la connexion.`,
            accountingMethods: {
                label: 'Quand exporter',
                description: 'Choisissez quand exporter les dépenses :',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’exercice',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses remboursables seront exportées une fois l’approbation finale obtenue',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses payées de votre poche seront exportées une fois remboursées',
                },
            },
        },
        workspaceList: {
            joinNow: 'Rejoindre maintenant',
            askToJoin: 'Demander à rejoindre',
        },
        xero: {
            organization: 'Organisation Xero',
            organizationDescription: 'Choisissez l’organisation Xero depuis laquelle vous souhaitez importer des données.',
            importDescription: 'Choisissez quelles configurations de codage importer de Xero vers Expensify.',
            accountsDescription: 'Votre plan comptable Xero sera importé dans Expensify en tant que catégories.',
            accountsSwitchTitle: 'Choisissez d’importer les nouveaux comptes en tant que catégories activées ou désactivées.',
            accountsSwitchDescription: 'Les catégories activées seront disponibles pour que les membres puissent les sélectionner lors de la création de leurs dépenses.',
            trackingCategories: 'Catégories de suivi',
            trackingCategoriesDescription: 'Choisissez comment gérer les catégories de suivi Xero dans Expensify.',
            mapTrackingCategoryTo: (categoryName: string) => `Faire correspondre la catégorie Xero ${categoryName} à`,
            mapTrackingCategoryToDescription: (categoryName: string) => `Choisissez où faire correspondre ${categoryName} lors de l’exportation vers Xero.`,
            customers: 'Refacturer les clients',
            customersDescription:
                'Choisissez si vous souhaitez refacturer les clients dans Expensify. Vos contacts clients Xero peuvent être associés aux dépenses et seront exportés vers Xero en tant que facture de vente.',
            taxesDescription: 'Choisissez comment gérer les taxes Xero dans Expensify.',
            notImported: 'Non importé',
            notConfigured: 'Non configuré',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Contact Xero par défaut',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: 'Tags',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: 'Champs de note de frais',
            },
            exportDescription: 'Configurez la façon dont les données Expensify sont exportées vers Xero.',
            purchaseBill: 'Facture d’achat',
            exportDeepDiveCompanyCard:
                'Les dépenses exportées seront enregistrées comme des transactions bancaires sur le compte bancaire Xero ci-dessous, et les dates de transaction correspondront aux dates figurant sur votre relevé bancaire.',
            bankTransactions: 'Transactions bancaires',
            travelBillingDescription: 'Les frais de voyage seront exportés sous forme de transactions bancaires vers le compte Xero indiqué ci-dessous.',
            xeroBankAccount: 'Compte bancaire Xero',
            bankAccount: 'Compte bancaire',
            xeroBankAccountDescription: 'Choisissez où les dépenses seront enregistrées comme transactions bancaires.',
            exportExpensesDescription: 'Les notes de frais seront exportées sous forme de facture d’achat avec la date et le statut sélectionnés ci-dessous.',
            purchaseBillDate: 'Date de facture d’achat',
            exportInvoices: 'Exporter les factures en',
            salesInvoice: 'Facture de vente',
            exportInvoicesDescription: 'Les factures de vente affichent toujours la date à laquelle la facture a été envoyée.',
            advancedConfig: {
                autoSyncDescription: 'Expensify se synchronisera automatiquement avec Xero tous les jours.',
                purchaseBillStatusTitle: 'Statut de la facture d’achat',
                reimbursedReportsDescription: 'Chaque fois qu’une note de frais est payée via Expensify ACH, le règlement de facture correspondant sera créé dans le compte Xero ci-dessous.',
                xeroBillPaymentAccount: 'Compte de paiement de factures Xero',
                xeroInvoiceCollectionAccount: 'Compte d’encaissement des factures Xero',
                xeroBillPaymentAccountDescription: 'Choisissez d’où payer les factures et nous créerons le paiement dans Xero.',
                invoiceAccountSelectorDescription: 'Choisissez où recevoir les paiements de factures et nous créerons le paiement dans Xero.',
                xeroFxExpenseAccount: 'Compte de frais de conversion de devise Xero',
                fxExpenseAccountDescription:
                    'Lorsque votre entreprise prend en charge le coût de conversion de devise sur un paiement effectué à l’étranger, nous comptabiliserons ce coût sur ce compte dans Xero en tant qu’opération de décaissement.',
            },
            exportDate: {
                label: 'Date de facture d’achat',
                description: 'Utiliser cette date lors de l’exportation des notes de frais vers Xero.',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date de la dernière dépense',
                        description: 'Date de la dépense la plus récente sur la note de frais.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Date d’exportation',
                        description: 'Date à laquelle la note de frais a été exportée vers Xero.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Date de soumission',
                        description: 'Date à laquelle la note de frais a été soumise pour approbation.',
                    },
                },
            },
            invoiceStatus: {
                label: 'Statut de la facture d’achat',
                description: 'Utilisez ce statut lors de l’exportation des factures d’achat vers Xero.',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: 'Brouillon',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: 'En attente d’approbation',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: 'En attente de paiement',
                },
            },
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: 'Veuillez ajouter le compte dans Xero et synchroniser à nouveau la connexion',
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans Xero et synchroniser de nouveau la connexion',
            accountingMethods: {
                label: 'Quand exporter',
                description: 'Choisissez quand exporter les dépenses :',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’exercice',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses remboursables seront exportées une fois l’approbation finale obtenue',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses payées de votre poche seront exportées une fois remboursées',
                },
            },
        },
        sageIntacct: {
            preferredExporter: 'Exportateur préféré',
            taxSolution: 'Solution fiscale',
            notConfigured: 'Non configuré',
            exportDate: {
                label: 'Date d’exportation',
                description: 'Utiliser cette date lors de l’exportation des notes de frais vers Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date de la dernière dépense',
                        description: 'Date de la dépense la plus récente sur la note de frais.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Date d’exportation',
                        description: 'Date à laquelle la note de frais a été exportée vers Sage Intacct.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Date de soumission',
                        description: 'Date à laquelle la note de frais a été soumise pour approbation.',
                    },
                },
            },
            reimbursableExpenses: {
                description: 'Définissez comment les dépenses payées de votre poche sont exportées vers Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: 'Notes de frais',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Factures fournisseurs',
                },
            },
            nonReimbursableExpenses: {
                description: 'Définissez comment les achats par carte d’entreprise sont exportés vers Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: 'Cartes de crédit',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Factures fournisseurs',
                },
            },
            travelBillingDescription: 'Les frais de voyage seront exportés comme des débits de carte de crédit vers le compte Sage Intacct indiqué ci-dessous.',
            creditCardAccount: 'Compte de carte de crédit',
            defaultVendor: 'Fournisseur par défaut',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable
                    ? `Définissez un fournisseur par défaut qui s’appliquera aux dépenses remboursables n’ayant pas de fournisseur correspondant dans Sage Intacct.`
                    : `Les dépenses qui ne peuvent pas être associées à vos fournisseurs Sage Intacct seront, par défaut, affectées à ce fournisseur.`,
            exportDescription: 'Configurez comment les données Expensify sont exportées vers Sage Intacct.',
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: `Veuillez ajouter le compte dans Sage Intacct et synchroniser à nouveau la connexion`,
            autoSync: 'Synchronisation automatique',
            autoSyncDescription: 'Expensify se synchronisera automatiquement avec Sage Intacct chaque jour.',
            inviteEmployees: 'Inviter des employés',
            inviteEmployeesDescription:
                'Importer les enregistrements d’employés Sage Intacct et inviter les employés dans cet espace de travail. Votre workflow d’approbation sera par défaut une approbation par le responsable et pourra être davantage configuré sur la page Membres.',
            syncReimbursedReports: 'Synchroniser les notes de frais remboursées',
            syncReimbursedReportsDescription:
                'Chaque fois qu’une note de frais est payée via Expensify ACH, le règlement de facture correspondant sera créé dans le compte Sage Intacct ci‑dessous.',
            paymentAccount: 'Compte de paiement Sage Intacct',
            accountingMethods: {
                label: 'Quand exporter',
                description: 'Choisissez quand exporter les dépenses :',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’exercice',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses remboursables seront exportées une fois l’approbation finale obtenue',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses payées de votre poche seront exportées une fois remboursées',
                },
            },
            fxExpenseAccount: 'Compte de frais de conversion de devise Sage Intacct',
            fxExpenseAccountDescription:
                'Lorsque votre entreprise prend en charge le coût de conversion de devise pour un paiement effectué à l’étranger, nous comptabiliserons ce coût dans ce compte dans Sage Intacct sous forme d’écriture de journal.',
        },
        certinia: {
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: 'Entreprise',
            autoSyncDescription: 'Expensify se synchronisera automatiquement avec Certinia chaque jour.',
            syncReimbursedReportsDescription:
                'Lorsque cette option est activée, chaque fois qu’une facture à payer est réglée dans FFA, la note de frais Expensify associée est automatiquement marquée comme remboursée.',
            taxNonBillable: 'Exporter la taxe comme non facturable',
            taxNonBillableDescription:
                'Lors de l’exportation de dépenses facturables codées avec des taux de taxe depuis Expensify, la partie taxe sera marquée comme non facturable lors de l’exportation vers Certinia PSA.',
            foreignCurrencyAmount: 'Exporter le montant en devise étrangère',
            foreignCurrencyAmountDescription:
                'Si vous exportez des dépenses remboursables sous forme de notes de frais, nous exporterons vers Certinia le montant étranger d’origine de chaque transaction, s’il existe.',
            exportDescription: 'Configurez comment les données Expensify sont exportées vers Certinia.',
            payableInvoices: 'Factures à payer',
            exportStatus: {
                label: 'Statut de facture à payer',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: 'Terminé',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: 'En cours',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: 'Approuvé',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: 'Soumis',
                },
            },
            reportExportStatus: {
                label: 'Statut de la note de frais',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: 'Approuvé',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: 'Soumis',
                },
            },
            exportDate: {
                label: 'Date d’échéance de la facture',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: 'Date de la dernière dépense',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: 'Date de soumission de la note de frais',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: 'Date d’exportation',
                },
            },
            exportReimbursable: {
                label: 'Exporter les dépenses remboursables en tant que',
                helperText: 'Les dépenses marquées comme remboursables seront exportées en tant que factures à payer établies au nom de l’employé.',
            },
            exportNonReimbursable: {label: 'Exporter les dépenses non remboursables en tant que'},
            expenseReports: 'Notes de frais',
            exportReimbursableExpenseReports: {helperText: 'Les dépenses marquées comme remboursables seront exportées en tant que notes de frais établies au nom de l’employé.'},
            exportNonReimbursableExpenseReports: {helperText: 'Les dépenses marquées comme non remboursables seront exportées en tant que notes de frais établies au nom de l’employé.'},
            noVendorsFoundDescription: 'Veuillez synchroniser à nouveau la connexion après l’ajout des fournisseurs dans Certinia.',
            noCompaniesFound: 'Aucune entreprise trouvée',
            noCompaniesFoundDescription: 'Veuillez synchroniser à nouveau la connexion après l’ajout des entreprises dans Certinia.',
            prerequisites: {
                title: 'Avant de vous connecter',
                installBundle: 'Installer le module Expensify',
                installBundlePSAHeader: 'Pour les connexions PSA/SRP :',
                installBundleDescription: 'Installez le bundle Expensify dans Salesforce en cliquant sur ce lien :',
                installBundlePSALink: ({version}: {version: string}) => `Installer le bundle Expensify PSA/SRP (version ${version})`,
                installBundleFFAHeader: 'Pour les connexions FFA :',
                installBundleFFALink: ({version}: {version: string}) => `Installer le bundle Expensify pour FFA (version ${version})`,
                installBundleConfirm: 'J’ai installé le paquet',
                setupContacts: 'Configurer l’utilisateur et les contacts',
                setupContactsBullet1:
                    'Créez à la fois un Utilisateur et un Contact pour vous-même s’ils n’existent pas encore dans Certinia, en veillant à ce que l’adresse e-mail corresponde à votre adresse e-mail principale dans Expensify.',
                setupContactsBullet2:
                    'Créez des contacts pour chaque employé qui soumettra des notes de frais et pour chaque approbateur de notes de frais. Assurez-vous que l’adresse e-mail de chaque contact corresponde à l’adresse e-mail du compte Expensify de l’employé.',
                setupContactsBullet3: 'Définissez des contrôles d’autorisation pour votre utilisateur pour chaque contact/ressource.',
                setupContactsConfirm: 'J’ai configuré l’utilisateur et les contacts',
                oauth: 'Se connecter via Salesforce',
                oauthDescription: 'Pour terminer la configuration, vous devez vous connecter via Salesforce et Certinia.\n\nUtilisez le bouton ci-dessous pour continuer.',
                connectButton: 'Se connecter à Certinia',
                connectSandboxButton: 'Se connecter à Certinia Sandbox',
            },
            import: {
                chartOfAccounts: 'Plan comptable',
                chartOfAccountsDescription: 'Le plan comptable est importé dans Expensify en tant que catégories.',
                dimensionMapping: ({n}: {n: number}) => `Dimension ${n}`,
                dimensions: {dimension1: 'Dimension 1', dimension2: 'Dimension 2', dimension3: 'Dimension 3', dimension4: 'Dimension 4'},
                doNotMap: 'Ne pas mapper',
                doNotMapSubtitle: 'Utiliser la ressource employé par défaut',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: 'Ne pas mapper',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: 'Importé comme tags',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: 'Importé en tant que champs de note de frais',
                },
                expenseTypeGlaMappings: 'Correspondances GLA par type de dépense',
                expenseTypeGlaMappingsDescription: 'Les correspondances des comptes GLA de type de dépense FinancialForce sont importées dans Expensify en tant que catégories.',
                tagsMappedTo: 'Les tags doivent être associés à',
                milestones: 'Jalons',
                milestonesDescription: 'Lorsque cette option est activée, les jalons associés aux projets PSA sont synchronisés avec Expensify.',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: 'Projets et affectations',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: 'Projets',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: 'Affectations',
                },
            },
            fxExpenseAccount: 'Compte de frais de conversion de devise',
            fxExpenseAccountDescription:
                'Lorsque votre entreprise prend en charge les frais de conversion de devise sur un paiement effectué à l’étranger, nous ajouterons ces frais à la facture à payer en tant que ligne imputée à ce compte.',
            noExpenseAccountsFound: 'Aucun compte trouvé',
            noExpenseAccountsFoundDescription: 'Veuillez synchroniser à nouveau la connexion après l’ajout des comptes du grand livre général dans Certinia.',
        },
        netsuite: {
            subsidiary: 'Filiale',
            subsidiarySelectDescription: 'Choisissez la filiale dans NetSuite à partir de laquelle vous souhaitez importer des données.',
            exportDescription: 'Configurez comment les données Expensify sont exportées vers NetSuite.',
            exportInvoices: 'Exporter les factures vers',
            journalEntriesTaxPostingAccount: 'Compte de comptabilisation de taxe des écritures de journal',
            journalEntriesProvTaxPostingAccount: 'Compte de comptabilisation de la taxe provinciale des écritures de journal',
            foreignCurrencyAmount: 'Exporter le montant en devise étrangère',
            exportToNextOpenPeriod: 'Exporter vers la prochaine période ouverte',
            exportToNextOpenPeriodLockedSubtitle:
                "Pour désactiver l'exportation vers la prochaine période ouverte, désactivez d'abord la division des exportations non remboursables par période.",
            splitExportsByPostingPeriod: 'Diviser les exportations par période comptable',
            splitExportsByPostingPeriodSubtitle:
                "Activez l'exportation vers la prochaine période ouverte pour activer la division des exportations non remboursables par période dans NetSuite",
            nonReimbursableJournalPostingAccount: 'Compte de saisie des écritures non remboursables',
            reimbursableJournalPostingAccount: 'Compte de comptabilisation des écritures remboursables',
            journalPostingPreference: {
                label: 'Préférence de comptabilisation des écritures de journal',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: 'Saisie unique pour chaque dépense',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: 'Entrée unique et détaillée pour chaque rapport',
                },
            },
            invoiceItem: {
                label: 'Élément de facture',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: 'Créez-en une pour moi',
                        description: 'Nous créerons un « poste de facture Expensify » pour vous lors de l’export (s’il n’en existe pas déjà un).',
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: 'Sélectionner un existant',
                        description: 'Nous associerons les factures d’Expensify à l’élément sélectionné ci-dessous.',
                    },
                },
            },
            exportDate: {
                label: 'Date d’exportation',
                description: 'Utiliser cette date lors de l’exportation des notes de frais vers NetSuite.',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date de la dernière dépense',
                        description: 'Date de la dépense la plus récente sur la note de frais.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: 'Date d’exportation',
                        description: 'Date à laquelle la note de frais a été exportée vers NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: 'Date de soumission',
                        description: 'Date à laquelle la note de frais a été soumise pour approbation.',
                    },
                },
            },
            creditCardAccount: 'Compte de carte de crédit',
            creditCardAccountHelperText: (isSet: boolean) =>
                isSet
                    ? "Nous utiliserons ce compte pour les cartes qui n'ont pas leur propre compte d'exportation."
                    : "Choisissez un compte par défaut. Nous l'utiliserons pour les cartes qui n'ont pas leur propre compte d'exportation.",
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) =>
                isSet
                    ? "Nous utiliserons ce fournisseur pour les dépenses qui n'ont pas de fournisseur."
                    : "Choisissez un fournisseur par défaut. Nous l'utiliserons pour les dépenses qui n'ont pas de fournisseur.",
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: 'Frais de carte de crédit',
                        nonReimbursableDescription:
                            "Les dépenses des cartes d'entreprise seront exportées vers NetSuite en tant que frais de carte de crédit individuels, datés de chaque achat.",
                        legacyTaxHelper:
                            "Les frais de carte de crédit ne prennent pas en charge le NetSuite legacy tax. Si vous utilisez le legacy tax, choisissez un autre type d'exportation.",
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: 'Notes de frais',
                        reimbursableDescription: 'Les dépenses payées de votre poche seront exportées sous forme de notes de frais vers NetSuite.',
                        nonReimbursableDescription: 'Les dépenses de carte d’entreprise seront exportées en notes de frais vers NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: 'Factures fournisseurs',
                        reimbursableDescription: Str.dedent(`
                            Les dépenses remboursables seront exportées sous forme de factures payables au fournisseur NetSuite spécifié ci-dessous.

                            Si vous souhaitez définir un fournisseur spécifique pour chaque carte, allez dans *Paramètres > Domaines > Cartes d'entreprise*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Les dépenses de cartes d’entreprise seront exportées comme factures à payer au fournisseur NetSuite indiqué ci-dessous.

                            Si vous souhaitez définir un fournisseur spécifique pour chaque carte, allez dans *Paramètres > Domaines > Cartes d’entreprise*.
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: 'Écritures comptables',
                        reimbursableDescription: Str.dedent(`
                            Les dépenses hors de sa poche seront exportées en tant qu’écritures comptables vers le compte NetSuite spécifié ci-dessous.

                            Si vous souhaitez définir un fournisseur spécifique pour chaque carte, accédez à *Paramètres > Domaines > Cartes d’entreprise*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Les dépenses de carte d’entreprise seront exportées en tant qu’écritures comptables vers le compte NetSuite indiqué ci-dessous.

                            Si vous souhaitez définir un fournisseur spécifique pour chaque carte, accédez à *Paramètres > Domaines > Cartes d’entreprise*.
                        `),
                        travelDescription: 'Les frais de voyage seront exportés sous forme d’écritures de journal vers le compte NetSuite indiqué ci-dessous.',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    'Si vous basculez le paramètre d’exportation de carte société vers les notes de frais, les fournisseurs NetSuite et les comptes de comptabilisation pour les cartes individuelles seront désactivés.\n\nNe vous inquiétez pas, nous conserverons vos sélections précédentes au cas où vous souhaiteriez revenir en arrière plus tard.',
            },
            advancedConfig: {
                autoSyncDescription: 'Expensify se synchronisera automatiquement avec NetSuite chaque jour.',
                reimbursedReportsDescription:
                    'Chaque fois qu’une note de frais est payée via Expensify ACH, le règlement de facture correspondant sera créé dans le compte NetSuite ci-dessous.',
                reimbursementsAccount: 'Compte de remboursements',
                reimbursementsAccountDescription: 'Choisissez le compte bancaire que vous utiliserez pour les remboursements, et nous créerons le paiement associé dans NetSuite.',
                collectionsAccount: 'Compte de recouvrement',
                collectionsAccountDescription: 'Une fois qu’une facture est marquée comme payée dans Expensify et exportée vers NetSuite, elle apparaîtra dans le compte ci-dessous.',
                approvalAccount: 'Compte d’approbation des dettes fournisseurs',
                approvalAccountDescription:
                    'Choisissez le compte sur lequel les transactions seront approuvées dans NetSuite. Si vous synchronisez des notes de frais remboursées, c’est également le compte sur lequel les paiements de factures seront créés.',
                defaultApprovalAccount: 'Paramètre NetSuite par défaut',
                inviteEmployees: 'Inviter les employés et définir les approbations',
                inviteEmployeesDescription:
                    'Importer les fiches employés NetSuite et inviter les employés dans cet espace de travail. Votre workflow d’approbation sera par défaut une approbation par le responsable et pourra être davantage configuré sur la page *Membres*.',
                autoCreateEntities: 'Créer automatiquement des employés/fournisseurs',
                enableCategories: 'Activer les nouvelles catégories importées',
                customFormID: 'ID de formulaire personnalisé',
                customFormIDDescription:
                    'Par défaut, Expensify créera des écritures en utilisant le formulaire de transaction préféré défini dans NetSuite. Vous pouvez également désigner un formulaire de transaction spécifique à utiliser.',
                customFormIDReimbursable: 'Dépense personnelle',
                customFormIDNonReimbursable: 'Dépense sur carte d’entreprise',
                exportReportsTo: {
                    label: 'Niveau d’approbation de la note de frais',
                    description:
                        'Une fois qu’une note de frais est approuvée dans Expensify et exportée vers NetSuite, vous pouvez définir un niveau d’approbation supplémentaire dans NetSuite avant la comptabilisation.',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'Préférence NetSuite par défaut',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: 'Uniquement approuvé par le superviseur',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: 'Uniquement approuvé par la comptabilité',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: 'Superviseur et comptabilité approuvés',
                    },
                },
                accountingMethods: {
                    label: 'Quand exporter',
                    description: 'Choisissez quand exporter les dépenses :',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’exercice',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses remboursables seront exportées une fois l’approbation finale obtenue',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses payées de votre poche seront exportées une fois remboursées',
                    },
                },
                exportVendorBillsTo: {
                    label: 'Niveau d’approbation de facture fournisseur',
                    description:
                        'Une fois qu’une facture fournisseur est approuvée dans Expensify et exportée vers NetSuite, vous pouvez définir un niveau d’approbation supplémentaire dans NetSuite avant la comptabilisation.',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'Préférence NetSuite par défaut',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: 'En attente d’approbation',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: 'Approuvé pour publication',
                    },
                },
                exportJournalsTo: {
                    label: 'Niveau d’approbation des écritures comptables',
                    description:
                        'Une fois qu’une écriture comptable est approuvée dans Expensify et exportée vers NetSuite, vous pouvez définir un niveau d’approbation supplémentaire dans NetSuite avant la comptabilisation.',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'Préférence NetSuite par défaut',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: 'En attente d’approbation',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: 'Approuvé pour publication',
                    },
                },
                error: {
                    customFormID: 'Veuillez saisir un ID de formulaire personnalisé numérique valide',
                },
                fxExpenseAccount: 'Compte de frais de conversion de devise',
                fxExpenseAccountDescription:
                    'Lorsque votre entreprise prend en charge les frais de conversion de devise pour un remboursement payé à l’étranger, nous comptabiliserons ces frais dans le compte NetSuite ci‑dessous sous forme d’écriture de journal.',
            },
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: 'Veuillez ajouter le compte dans NetSuite et synchroniser à nouveau la connexion',
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans NetSuite et synchroniser à nouveau la connexion',
            noItemsFound: 'Aucun article de facture trouvé',
            noItemsFoundDescription: 'Veuillez ajouter des éléments de facture dans NetSuite et synchroniser à nouveau la connexion',
            noSubsidiariesFound: 'Aucune filiale trouvée',
            noSubsidiariesFoundDescription: 'Veuillez ajouter une filiale dans NetSuite et synchroniser à nouveau la connexion',
            tokenInput: {
                title: 'Configuration NetSuite',
                tokenAuthenticationPrompt: {
                    beforeLink: 'Ou connectez-vous plutôt avec',
                    link: 'l’authentification par jeton',
                    afterLink: '(SOAP).',
                },
                formSteps: {
                    installBundle: {
                        title: 'Installer le bundle Expensify',
                        description: 'Dans NetSuite, allez dans *Customization > SuiteBundler > Search & Install Bundles* > recherchez « Expensify » > installez le bundle.',
                    },
                    enableTokenAuthentication: {
                        title: 'Activer l’authentification basée sur les jetons',
                        description: 'Dans NetSuite, accédez à *Setup > Company > Enable Features > SuiteCloud* > activez *token-based authentication*.',
                    },
                    enableSoapServices: {
                        title: 'Activer les services Web SOAP',
                        description: 'Dans NetSuite, allez dans *Setup > Company > Enable Features > SuiteCloud* et activez *SOAP Web Services*.',
                    },
                    createAccessToken: {
                        title: 'Créer un jeton d’accès',
                        description:
                            'Dans NetSuite, allez dans *Setup > Users/Roles > Access Tokens* > créez un jeton d’accès pour l’application « Expensify » et soit le rôle « Expensify Integration », soit le rôle « Administrator ».\n\n*Important :* Assurez-vous d’enregistrer le *Token ID* et le *Token Secret* de cette étape. Vous en aurez besoin pour l’étape suivante.',
                    },
                    enterCredentials: {
                        title: 'Saisissez vos identifiants NetSuite',
                        formInputs: {
                            netSuiteAccountID: 'ID de compte NetSuite',
                            netSuiteTokenID: 'ID de jeton',
                            netSuiteTokenSecret: 'Secret du jeton',
                        },
                        netSuiteAccountIDDescription: 'Dans NetSuite, accédez à *Setup > Integration > SOAP Web Services Preferences*.',
                    },
                    enableOAuth: {
                        title: 'Activer OAuth 2.0',
                        description: 'Dans NetSuite, allez dans *Setup > Company > Enable Features > SuiteCloud* > sous *Manage Authentication*, activez *OAuth 2.0*.',
                    },
                    enableRestWebServices: {
                        title: 'Activer les services web REST',
                        description: 'Dans NetSuite, accédez à *Setup > Company > Enable Features > SuiteCloud* puis, sous *SuiteTalk (Web Services)*, activez *REST Web Services*.',
                    },
                },
            },
            import: {
                expenseCategories: 'Catégories de dépenses',
                expenseCategoriesDescription: 'Vos catégories de dépenses NetSuite seront importées dans Expensify en tant que catégories.',
                crossSubsidiaryCustomers: 'Clients/projets inter-filiales',
                importFields: {
                    departments: {
                        title: 'Services',
                        subtitle: 'Choisissez comment gérer les *départements* NetSuite dans Expensify.',
                    },
                    classes: {
                        title: 'Cours',
                        subtitle: 'Choisissez comment gérer les *classes* dans Expensify.',
                    },
                    locations: {
                        title: 'Lieux',
                        subtitle: 'Choisissez comment gérer les *emplacements* dans Expensify.',
                    },
                },
                customersOrJobs: {
                    title: 'Clients/projets',
                    subtitle: 'Choisissez comment gérer les *clients* et les *projets* NetSuite dans Expensify.',
                    importCustomers: 'Importer des clients',
                    importJobs: 'Importer des projets',
                    customers: 'clients',
                    jobs: 'projets',
                    label: (importFields: string[], importType: string) => `${importFields.join('et')}, ${importType}`,
                },
                importTaxDescription: 'Importer les groupes de taxes depuis NetSuite.',
                importCustomFields: {
                    chooseOptionBelow: 'Choisissez une option ci-dessous :',
                    label: (importedTypes: string[]) => `Importé en tant que ${importedTypes.join('et')}`,
                    requiredFieldError: (fieldName: string) => `Veuillez saisir le ${fieldName}`,
                    customSegments: {
                        title: 'Segments/enregistrements personnalisés',
                        addText: 'Ajouter un segment/enregistrement personnalisé',
                        recordTitle: 'Segment/enregistrement personnalisé',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: 'Afficher les instructions détaillées',
                        helpText: 'sur la configuration de segments/enregistrements personnalisés.',
                        emptyTitle: 'Ajouter un segment personnalisé ou un enregistrement personnalisé',
                        fields: {
                            segmentName: 'Nom',
                            internalID: 'ID interne',
                            scriptID: 'ID de script',
                            customRecordScriptID: 'ID de colonne de transaction',
                            mapping: 'Affiché comme',
                        },
                        removeTitle: 'Supprimer le segment/enregistrement personnalisé',
                        removePrompt: 'Voulez-vous vraiment supprimer ce segment/enregistrement personnalisé ?',
                        addForm: {
                            customSegmentName: 'nom de segment personnalisé',
                            customRecordName: 'nom d’enregistrement personnalisé',
                            segmentTitle: 'Segment personnalisé',
                            customSegmentAddTitle: 'Ajouter un segment personnalisé',
                            customRecordAddTitle: 'Ajouter un enregistrement personnalisé',
                            recordTitle: 'Enregistrement personnalisé',
                            segmentRecordType: 'Voulez-vous ajouter un segment personnalisé ou un enregistrement personnalisé ?',
                            customSegmentNameTitle: 'Quel est le nom du segment personnalisé ?',
                            customRecordNameTitle: 'Quel est le nom de l’enregistrement personnalisé ?',
                            customSegmentNameFooter: `Vous pouvez trouver les noms de segments personnalisés dans NetSuite, dans la page *Customizations > Links, Records & Fields > Custom Segments*.

_Pour des instructions plus détaillées, [consultez notre site d’aide](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})._`,
                            customRecordNameFooter: `Vous pouvez trouver les noms d’enregistrements personnalisés dans NetSuite en saisissant « Transaction Column Field » dans la recherche globale.

_Pour des instructions plus détaillées, [consultez notre site d’aide](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})._`,
                            customSegmentInternalIDTitle: 'Quel est l’ID interne ?',
                            customSegmentInternalIDFooter: `Tout d’abord, assurez-vous d’avoir activé les ID internes dans NetSuite sous *Home > Set Preferences > Show Internal ID.*

Vous pouvez trouver les ID internes des segments personnalisés dans NetSuite sous :

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Cliquez sur un segment personnalisé.
3. Cliquez sur l’hyperlien à côté de *Custom Record Type*.
4. Trouvez l’ID interne dans le tableau en bas de la page.

_Pour des instructions plus détaillées, [consultez notre site d’aide](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordInternalIDFooter: `Vous pouvez trouver les ID internes des enregistrements personnalisés dans NetSuite en suivant ces étapes :

1. Saisissez « Transaction Line Fields » dans la recherche globale.
2. Cliquez sur un enregistrement personnalisé.
3. Recherchez l’ID interne sur le côté gauche.

_Pour des instructions plus détaillées, [visitez notre site d’aide](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})._`,
                            customSegmentScriptIDTitle: 'Quel est l’ID du script ?',
                            customSegmentScriptIDFooter: `Vous pouvez trouver les ID de script de segment personnalisé dans NetSuite sous :

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Cliquez sur un segment personnalisé.
3. Cliquez sur l’onglet *Application and Sourcing* en bas de la page, puis :
    a. Si vous souhaitez afficher le segment personnalisé comme un *tag* (au niveau de la ligne) dans Expensify, cliquez sur le sous‑onglet *Transaction Columns* et utilisez le *Field ID*.
    b. Si vous souhaitez afficher le segment personnalisé comme un *champ de note de frais* (au niveau de la note de frais) dans Expensify, cliquez sur le sous‑onglet *Transactions* et utilisez le *Field ID*.

_Pour des instructions plus détaillées, [consultez notre site d’aide](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordScriptIDTitle: 'Quel est l’ID de la colonne de transaction ?',
                            customRecordScriptIDFooter: `Vous pouvez trouver les ID de script d’enregistrement personnalisé dans NetSuite sous :

1. Saisissez « Transaction Line Fields » dans la recherche globale.
2. Cliquez sur un enregistrement personnalisé.
3. Recherchez l’ID de script sur le côté gauche.

_Pour des instructions plus détaillées, [visitez notre site d’aide](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})._`,
                            customSegmentMappingTitle: 'Comment ce segment personnalisé doit-il être affiché dans Expensify ?',
                            customRecordMappingTitle: 'Comment cet enregistrement personnalisé doit-il être affiché dans Expensify ?',
                        },
                        errors: {
                            uniqueFieldError: (fieldName: string) => `Un segment/enregistrement personnalisé avec ce ${fieldName?.toLowerCase()} existe déjà`,
                        },
                    },
                    customLists: {
                        title: 'Listes personnalisées',
                        addText: 'Ajouter une liste personnalisée',
                        recordTitle: 'Liste personnalisée',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: 'Afficher les instructions détaillées',
                        helpText: 'sur la configuration des listes personnalisées.',
                        emptyTitle: 'Ajouter une liste personnalisée',
                        fields: {
                            listName: 'Nom',
                            internalID: 'ID interne',
                            transactionFieldID: 'ID du champ de transaction',
                            mapping: 'Affiché comme',
                        },
                        removeTitle: 'Supprimer la liste personnalisée',
                        removePrompt: 'Voulez-vous vraiment supprimer cette liste personnalisée ?',
                        addForm: {
                            listNameTitle: 'Choisir une liste personnalisée',
                            transactionFieldIDTitle: 'Quel est l’ID du champ de transaction ?',
                            transactionFieldIDFooter: `Vous pouvez trouver les ID de champs de transaction dans NetSuite en suivant ces étapes :

1. Saisissez « Transaction Line Fields » dans la recherche globale.
2. Cliquez sur une liste personnalisée.
3. Trouvez l’ID du champ de transaction sur le côté gauche.

_Pour des instructions plus détaillées, [visitez notre site d’aide](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            mappingTitle: 'Comment cette liste personnalisée doit-elle être affichée dans Expensify ?',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `Une liste personnalisée avec cet ID de champ de transaction existe déjà`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'Par défaut employé NetSuite',
                        description: 'Non importé dans Expensify, appliqué à l’export',
                        footerContent: (importField: string) =>
                            `Si vous utilisez ${importField} dans NetSuite, nous appliquerons la valeur par défaut définie sur la fiche employé lors de l’export vers une note de frais ou une écriture de journal.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: 'Tags',
                        description: 'Niveau poste de ligne',
                        footerContent: (importField: string) => `${startCase(importField)} sera sélectionnable pour chaque dépense individuelle sur la note de frais de l’employé.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: 'Champs de note de frais',
                        description: 'Niveau de la note de frais',
                        footerContent: (importField: string) => `La sélection ${startCase(importField)} s’appliquera à toutes les dépenses sur la note de frais d’un employé.`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Configuration Sage Intacct',
            prerequisitesTitle: 'Avant de vous connecter…',
            downloadExpensifyPackage: 'Télécharger le package Expensify pour Sage Intacct',
            followSteps: 'Suivez les étapes de notre tutoriel : Comment se connecter à Sage Intacct',
            enterCredentials: 'Saisissez vos identifiants Sage Intacct',
            entity: 'Entité',
            employeeDefault: "Valeur par défaut de l'employé Sage Intacct",
            employeeDefaultDescription: 'Le service par défaut de l’employé sera appliqué à ses dépenses dans Sage Intacct s’il en existe un.',
            displayedAsTagDescription: 'Le service pourra être sélectionné pour chaque dépense individuelle sur la note de frais d’un employé.',
            displayedAsReportFieldDescription: 'La sélection de département sera appliquée à toutes les dépenses sur la note de frais d’un employé.',
            toggleImportTitle: (mappingTitle: string) => `Choisissez comment gérer Sage Intacct <strong>${mappingTitle}</strong> dans Expensify.`,
            expenseTypes: 'Types de dépenses',
            expenseTypesDescription: 'Vos types de dépenses Sage Intacct seront importés dans Expensify en tant que catégories.',
            accountTypesDescription: 'Votre plan comptable Sage Intacct sera importé dans Expensify en tant que catégories.',
            importTaxDescription: 'Importer le taux de taxe sur les achats depuis Sage Intacct.',
            userDefinedDimensions: 'Dimensions définies par l’utilisateur',
            addUserDefinedDimension: 'Ajouter une dimension définie par l’utilisateur',
            integrationName: 'Nom de l’intégration',
            dimensionExists: 'Une dimension portant ce nom existe déjà.',
            removeDimension: 'Supprimer la dimension définie par l’utilisateur',
            removeDimensionPrompt: 'Voulez-vous vraiment supprimer cette dimension définie par l’utilisateur ?',
            userDefinedDimension: 'Dimension définie par l’utilisateur',
            addAUserDefinedDimension: 'Ajouter une dimension définie par l’utilisateur',
            detailedInstructionsLink: 'Afficher les instructions détaillées',
            detailedInstructionsRestOfSentence: 'sur l’ajout de dimensions définies par l’utilisateur.',
            userDimensionsAdded: () => ({
                one: '1 UDD ajouté',
                other: (count: number) => `${count} DDU ajoutés`,
            }),
            mappingTitle: (mappingName: SageIntacctMappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return 'services';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return 'classes';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return 'emplacements';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return 'clients';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return 'projets (missions)';
                    default:
                        return 'mappages';
                }
            },
        },
        rillet: {
            rilletSetup: 'Configuration Rillet',
            enterCredentials: 'Saisissez votre clé API Rillet',
            howToFindAPIKey:
                '<strong>Recherche de votre clé API.</strong><ol><li>Connectez-vous à Rillet</li><li>Accédez à [organization name] -> Paramètres de l’organisation -> Accès API</li><li>Créez une clé API</li><li>Collez la clé API ci-dessous</li></ol>',
            entity: 'Entité',
            entitySelectDescription: 'Choisissez l’entité dans Rillet à partir de laquelle vous souhaitez importer des données.',
            noEntitiesFound: 'Aucune entité trouvée',
            noEntitiesFoundDescription: 'Veuillez ajouter une entité dans Rillet et synchroniser à nouveau la connexion',
            accountTypesDescription: 'Vos comptes Rillet seront importés en tant que catégories.',
            enableNewAccountsTitle: 'Activer les nouveaux comptes importés',
            enableNewAccountsDescription: 'Les nouveaux comptes Rillet seront disponibles en tant que catégories.',
            dimensionsImport: 'Toutes les dimensions Rillet sont importées en tant que tags',
            importDescription: 'Choisissez quelles configurations de codage importer depuis Rillet.',
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans Rillet et synchroniser de nouveau la connexion',
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: 'Veuillez ajouter des comptes dans Rillet et synchroniser à nouveau la connexion',
            exportDescription: 'Configurez comment les données Expensify sont exportées vers Rillet.',
            exportReimbursable: {
                label: 'Exporter les dépenses remboursables en tant que',
                values: {
                    REIMBURSEMENT: {label: 'Remboursements détaillés'},
                    VENDOR_BILL: {label: 'Factures fournisseur détaillées'},
                },
                description:
                    'Nous créerons une facture fournisseur détaillée ou un remboursement pour chaque note de frais Expensify. Si la période est clôturée, nous l’enregistrerons sur la prochaine période ouverte.',
            },
            exportDate: {
                label: 'Date d’impact dans le grand livre',
                description: 'Utiliser cette date lors de l’exportation des notes de frais vers Rillet.',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date de la dernière dépense',
                        description: 'Date de la dépense la plus récente figurant dans le rapport.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: "Date d'exportation",
                        description: "Date d'exportation du rapport vers Rillet.",
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Date de soumission',
                        description: 'Date de soumission du rapport pour approbation.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Exporter les dépenses de carte d’entreprise en tant que',
                values: {[CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {label: 'Cartes de crédit'}},
            },
            defaultCompanyCardVendor: {
                label: 'Fournisseur de carte entreprise par défaut',
                description: 'Choisissez un fournisseur Rillet par défaut pour les dépenses qui ne correspondent pas automatiquement.',
            },
            companyCardAccount: {label: 'Compte de carte d’entreprise', description: 'Choisissez où exporter les transactions de carte d’entreprise.'},
            noBankAccountsFound: 'Aucun compte bancaire trouvé',
            noBankAccountsFoundDescription: 'Veuillez ajouter des comptes bancaires dans Rillet et synchroniser à nouveau la connexion',
            autoSyncDescription: 'Synchronisez Rillet et Expensify automatiquement, chaque jour. Les notes de frais se synchronisent en temps réel.',
            accountingMethods: {
                label: 'Méthode d’exportation',
                description: 'Choisissez quand exporter les dépenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’exercice',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses hors poche seront exportées une fois définitivement approuvées',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses payées de votre poche seront exportées une fois réglées',
                },
            },
            syncReimbursedReports: 'Synchroniser les notes de frais remboursées',
            syncReimbursedReportsDescription: 'Lorsqu’une note de frais est payée par ACH ou marquée comme payée, un paiement sera généré dans ce compte.',
            syncExpensifyCardSettlements: 'Synchroniser les règlements de Carte Expensify',
            settlementAccount: {label: 'Compte de règlement de la Carte Expensify', description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Rillet.'},
            syncTravelBillingSettlements: 'Synchroniser les règlements de facturation de voyage consolidée',
            travelBillingSettlementAccount: {
                label: 'Compte de règlement de facturation de voyage consolidée',
                description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Rillet.',
            },
            exportToMultipleAccounts: 'Configurer l’export vers plusieurs comptes',
            cardProgramAccount: {
                label: 'Compte de programme de carte',
                description: 'Remplacer le compte d’espace de travail pour ces programmes de cartes.',
                descriptionLevel2: 'Remplacer le compte d’espace de travail pour ce programme de carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tous les programmes utilisent le compte par défaut';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programme avec compte personnalisé`;
                    }
                    return `${customAccountsCount} programmes avec comptes personnalisés`;
                },
            },
            cardAccount: {
                label: 'Compte par carte',
                description: 'Remplacez le compte de programme pour des cartes individuelles.',
                descriptionLevel2: 'Remplacer le compte de programme pour ces cartes.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Toutes les cartes utilisent des comptes de programme';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} carte avec compte personnalisé`;
                    }
                    return `${customAccountsCount} cartes avec comptes personnalisés`;
                },
            },
            fxExpenseAccount: {
                label: 'Compte de frais de conversion de devise Rillet',
                description:
                    'Lorsque votre entreprise prend en charge les frais de conversion de devise sur un paiement effectué à l’étranger, nous comptabiliserons ces frais sur ce compte dans Rillet sous forme d’écriture de journal.',
            },
            reimbursementAccount: {
                label: 'Compte de remboursement',
                description: 'Choisissez où exporter les dépenses remboursables.',
                accountRequiredError: 'Veuillez sélectionner un compte de remboursement Rillet.',
            },
            autoCreateVendor: 'Créer automatiquement des fournisseurs',
            autoCreateVendorDescription: "Expensify créera automatiquement des fournisseurs dans Rillet s'ils n'existent pas déjà.",
            achPaymentAccount: {label: 'Compte de paiement ACH', description: 'Choisissez l’origine de paiement des notes de frais et nous créerons le paiement dans Rillet.'},
        },
        dualEntry: {
            dualEntrySetup: 'Configuration DualEntry',
            enterCredentials: 'Saisissez votre clé API DualEntry',
            howToFindAPIKey:
                '<strong>Recherche de votre clé API.</strong><ol><li>Connectez-vous à DualEntry</li><li>Accédez à [organization name] -> Paramètres -> Accès développeur -> Clés API</li><li>Créez une clé API</li><li>Collez la clé API ci-dessous</li></ol>',
            company: 'Entreprise',
            companySelectDescription: 'Choisissez l’entreprise dans DualEntry depuis laquelle vous souhaitez importer des données.',
            noCompaniesFound: 'Aucune entreprise trouvée',
            noCompaniesFoundDescription: 'Veuillez ajouter une entreprise dans DualEntry et synchroniser à nouveau la connexion',
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans DualEntry et synchroniser à nouveau la connexion',
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: 'Veuillez ajouter des comptes dans DualEntry et synchroniser à nouveau la connexion',
            accountTypesDescription: 'Vos comptes DualEntry seront importés en tant que catégories.',
            enableNewAccountsTitle: 'Activer les nouveaux comptes importés',
            enableNewAccountsDescription: 'Les nouveaux comptes DualEntry seront disponibles en tant que catégories.',
            classificationsImport: 'Toutes les classifications DualEntry sont importées en tant que tags',
            importDescription: 'Choisissez les configurations de codage à importer depuis DualEntry.',
            exportDescription: 'Configurez comment les données Expensify sont exportées vers DualEntry.',
            exportReimbursable: {
                label: 'Exporter les dépenses remboursables en tant que',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: 'Factures fournisseurs',
                    },
                },
            },
            exportDate: {
                label: 'Date de la facture fournisseur',
                description: 'Utiliser cette date lors de l’exportation des notes de frais vers DualEntry.',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date de la dernière dépense',
                        description: 'Date de la dépense la plus récente figurant dans le rapport.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: "Date d'exportation",
                        description: "Date d'exportation du rapport vers DualEntry.",
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Date de soumission',
                        description: 'Date de soumission du rapport pour approbation.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Exporter les dépenses de carte d’entreprise en tant que',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: 'Dépenses directes',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Fournisseur par défaut pour toutes les cartes d’entreprise',
                description: 'Choisissez un fournisseur DualEntry par défaut pour les dépenses qui ne correspondent pas automatiquement.',
            },
            companyCardAccount: {
                label: 'Compte de carte d’entreprise',
                description: 'Choisissez où exporter les transactions de carte d’entreprise.',
            },
            exportToMultipleAccounts: 'Configurer l’export vers plusieurs comptes',
            cardProgramAccount: {
                label: 'Compte de programme de carte',
                description: 'Remplacer le compte d’espace de travail pour ces programmes de cartes.',
                descriptionLevel2: 'Remplacer le compte d’espace de travail pour ce programme de carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tous les programmes utilisent le compte par défaut';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programme avec compte personnalisé`;
                    }
                    return `${customAccountsCount} programmes avec comptes personnalisés`;
                },
            },
            cardAccount: {
                label: 'Compte par carte',
                description: 'Remplacez le compte de programme pour des cartes individuelles.',
                descriptionLevel2: 'Remplacer le compte de programme pour ces cartes.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Toutes les cartes utilisent des comptes de programme';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} carte avec compte personnalisé`;
                    }
                    return `${customAccountsCount} cartes avec comptes personnalisés`;
                },
            },
            autoSyncDescription: 'Synchronisez DualEntry et Expensify automatiquement, tous les jours. Les notes de frais se synchronisent en temps réel.',
            accountingMethods: {
                label: 'Méthode d’exportation',
                description: 'Choisissez quand exporter les dépenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’exercice',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses hors poche seront exportées une fois l’approbation finale donnée',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses engagées par les employés seront exportées une fois payées',
                },
            },
            syncReimbursedReports: 'Synchroniser les notes de frais remboursées',
            syncReimbursedReportsDescription: 'Lorsqu’une note de frais est payée par ACH ou marquée comme payée, un règlement de facture sera généré dans ce compte.',
            billPaymentAccount: {label: 'Compte de paiement des factures', description: 'Choisissez d’où payer les factures et nous créerons le paiement dans DualEntry.'},
            fxExpenseAccount: {
                label: 'Compte de frais de conversion de devise DualEntry',
                description:
                    'Lorsque votre entreprise prend en charge les frais de conversion de devise sur un paiement effectué à l’étranger, nous comptabiliserons ces frais sur ce compte dans DualEntry sous forme d’écriture de journal.',
            },
            syncExpensifyCardSettlements: 'Synchroniser les règlements de Carte Expensify',
            settlementAccount: {label: 'Compte de règlement de la Carte Expensify', description: 'Choisissez votre compte de règlement et nous créerons le paiement dans DualEntry.'},
            syncTravelBillingSettlements: 'Synchroniser les règlements de facturation de voyage consolidés',
            travelBillingSettlementAccount: {
                label: 'Compte de règlement de facturation de voyage consolidée',
                description: 'Choisissez votre compte de règlement et nous créerons le paiement dans DualEntry.',
            },
            travelBillingPayableAccount: {label: 'Compte fournisseur de facturation de voyage consolidée'},
        },
        type: {
            free: 'Gratuit',
            control: 'Contrôle',
            collect: 'Encaisser',
            submit: 'Soumettre',
        },
        companyCards: {
            balance: {
                currentBalance: 'Solde actuel',
                remainingLimit: 'Plafond restant',
                notAvailable: 'Non disponible',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) =>
                    `Le solde actuel est fourni par votre banque et a été mis à jour pour la dernière fois le ${lastUpdated}.`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) =>
                    `La limite restante est indiquée par votre banque et a été mise à jour pour la dernière fois le ${lastUpdated}.`,
                currentBalanceDescriptionNoTimestamp: 'Le solde actuel est indiqué par votre banque.',
                remainingLimitDescriptionNoTimestamp: 'La limite restante est indiquée par votre banque.',
            },
            addCards: 'Ajouter des cartes',
            selectCards: 'Sélectionner des cartes',
            fromOtherWorkspaces: "D'autres espaces de travail",
            addWorkEmail: 'Ajoutez votre adresse e-mail professionnelle',
            addWorkEmailDescription:
                'Ajoutez votre adresse e-mail professionnelle et définissez-la comme méthode de contact principale afin d’utiliser les flux existants d’autres espaces de travail.',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: 'Impossible de charger les flux de cartes',
                workspaceFeedsCouldNotBeLoadedMessage:
                    'Une erreur s’est produite lors du chargement des flux de cartes de l’espace de travail. Veuillez réessayer ou contacter votre administrateur.',
                feedCouldNotBeLoadedTitle: 'Impossible de charger ce flux',
                feedCouldNotBeLoadedMessage: 'Une erreur s’est produite lors du chargement de ce flux. Veuillez réessayer ou contacter votre administrateur.',
            },
            addNewCard: {
                other: 'Autre',
                fileImport: 'Importer des transactions depuis un fichier',
                createFileFeedHelpText: {
                    instructionStart: 'Sur la page suivante, vous téléchargerez un CSV de vos transactions par carte. ',
                    templateLink: 'Télécharger notre modèle',
                    instructionMiddle: ' ou consultez notre ',
                    helpGuideLink: 'guide d’aide',
                    instructionEnd: ' avant de l’importer.',
                },
                companyCardLayoutName: 'Nom de la disposition de carte entreprise',
                cardLayoutNameRequired: 'Le nom du layout de la carte entreprise est requis',
                downloadTemplate: 'Télécharger notre modèle',
                cardProviders: {
                    gl1025: 'Cartes American Express Corporate',
                    cdf: 'Cartes commerciales Mastercard',
                    vcf: 'Cartes commerciales Visa',
                    stripe: 'Cartes Stripe',
                },
                yourCardProvider: `Qui est l’émetteur de votre carte ?`,
                whoIsYourBankAccount: 'Quelle est votre banque ?',
                whereIsYourBankLocated: 'Où se trouve votre banque ?',
                howDoYouWantToConnect: 'Comment souhaitez-vous vous connecter à votre banque ?',
                learnMoreAboutOptions: `<muted-text>En savoir plus sur ces <a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">options</a>.</muted-text>`,
                commercialFeedDetails:
                    'Nécessite une configuration avec votre banque. Cette option est généralement utilisée par les grandes entreprises et est souvent la meilleure solution si vous êtes éligible.',
                commercialFeedPlaidDetails: `Nécessite une configuration avec votre banque, mais nous vous guiderons. Cette option est généralement limitée aux grandes entreprises.`,
                directFeedDetails: 'L’approche la plus simple. Connectez-vous immédiatement en utilisant vos identifiants principaux. Cette méthode est la plus courante.',
                enableFeed: {
                    title: (provider: string) => `Activer votre flux ${provider}`,
                    heading:
                        'Nous disposons d’une intégration directe avec l’émetteur de votre carte et pouvons importer rapidement et avec précision les données de vos transactions dans Expensify.\n\nPour commencer, il vous suffit de :',
                    visa: "Nous proposons des intégrations globales avec Visa, bien que l'éligibilité varie selon la banque et le programme de carte.\n\nPour commencer, il vous suffit de :",
                    mastercard:
                        'Nous proposons des intégrations globales avec Mastercard, bien que l’éligibilité varie selon la banque et le programme de carte.\n\nPour commencer, il vous suffit de :',
                    vcf: `1. Consultez [cet article d'aide](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP}) pour obtenir des instructions détaillées sur la configuration de vos cartes Visa Commercial Cards.

2. Contactez votre banque pour vérifier qu'elle prend en charge un flux commercial pour votre programme et demandez-lui de l'activer.

3. *Une fois le flux activé et que vous disposez de ses détails, passez à l'écran suivant.*`,
                    gl1025: `1. Consultez [cet article d’aide](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP}) pour savoir si American Express peut activer un flux commercial pour votre programme.

2. Une fois le flux activé, Amex vous enverra une lettre de mise en production.

3. *Une fois que vous avez les informations du flux, continuez vers l’écran suivant.*`,
                    cdf: `1. Consultez [cet article d'aide](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS}) pour des instructions détaillées sur la configuration de vos Mastercard Commercial Cards.

 2. Contactez votre banque pour vérifier qu'elle prend en charge un flux commercial pour votre programme et demandez-lui de l'activer.

3. *Une fois le flux activé et que vous disposez de ses détails, continuez vers l'écran suivant.*`,
                    stripe: `1. Accédez au tableau de bord Stripe, puis allez dans [Paramètres](${CONST.COMPANY_CARDS_STRIPE_HELP}).

2. Sous Intégrations de produits, cliquez sur Activer à côté de Expensify.

3. Une fois le flux activé, cliquez sur Soumettre ci-dessous et nous nous chargerons de l’ajouter.`,
                },
                whatBankIssuesCard: 'Quelle banque émet ces cartes ?',
                enterNameOfBank: 'Saisissez le nom de la banque',
                feedDetails: {
                    vcf: {
                        title: 'Quelles sont les informations du flux Visa ?',
                        processorLabel: 'ID processeur',
                        bankLabel: 'Identifiant de l’institution financière (banque)',
                        companyLabel: 'ID de l’entreprise',
                        helpLabel: 'Où puis-je trouver ces identifiants ?',
                    },
                    gl1025: {
                        title: `Quel est le nom du fichier de livraison Amex ?`,
                        fileNameLabel: 'Nom du fichier de livraison',
                        helpLabel: 'Où puis-je trouver le nom du fichier de livraison ?',
                    },
                    cdf: {
                        title: `Quel est l’ID de distribution Mastercard ?`,
                        distributionLabel: 'ID de distribution',
                        helpLabel: 'Où puis-je trouver l’ID de distribution ?',
                    },
                },
                amexCorporate: 'Sélectionnez ceci si le recto de vos cartes indique « Corporate »',
                amexBusiness: 'Sélectionnez ceci si le recto de vos cartes indique « Business »',
                amexPersonal: 'Sélectionnez ceci si vos cartes sont personnelles',
                error: {
                    pleaseSelectProvider: 'Veuillez sélectionner un fournisseur de carte avant de continuer',
                    pleaseSelectBankAccount: 'Veuillez sélectionner un compte bancaire avant de continuer',
                    pleaseSelectBank: 'Veuillez sélectionner une banque avant de continuer',
                    pleaseSelectCountry: 'Veuillez sélectionner un pays avant de continuer',
                    pleaseSelectFeedType: 'Veuillez sélectionner un type de flux avant de continuer',
                },
                exitModal: {
                    title: 'Quelque chose ne fonctionne pas ?',
                    prompt: 'Nous avons remarqué que vous n’aviez pas fini d’ajouter vos cartes. Si vous avez rencontré un problème, dites-le-nous afin que nous puissions vous aider à tout remettre sur les rails.',
                    confirmText: 'Signaler un problème',
                    cancelText: 'Ignorer',
                },
                csvColumns: {
                    cardNumber: 'Numéro de carte',
                    cardName: 'Nom de la carte',
                    postedDate: 'Date',
                    merchant: 'Commerçant',
                    amount: 'Montant',
                    currency: 'Devise',
                    ignore: 'Ignorer',
                    originalTransactionDate: 'Date de transaction d’origine',
                    originalAmount: 'Montant de l’achat',
                    originalCurrency: 'Devise de l’achat',
                    comment: 'Description',
                    category: 'Catégorie',
                    tag: 'Étiquette',
                    uniqueID: 'ID unique',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `Veuillez attribuer une colonne à chacun des attributs : ${missingColumns}.`,
                    duplicateColumns: (duplicateColumn: string) => `Oups ! Vous avez associé un seul champ (« ${duplicateColumn} ») à plusieurs colonnes. Veuillez vérifier et réessayer.`,
                    cardIdentityColumn: 'Veuillez associer un numéro de carte ou un nom de carte afin que les transactions puissent être rapprochées d’une carte.',
                },
                fileImportDescription: 'Une option manuelle si votre banque ne peut pas envoyer de flux.',
                duplicateFeedModal: {title: 'Flux de carte déjà connecté', prompt: 'Vous ne pouvez pas ajouter deux fois le même flux de carte au même espace de travail.'},
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: 'Dernier jour du mois',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: 'Dernier jour ouvrable du mois',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: 'Jour du mois personnalisé',
            },
            reimbursable: {
                title: 'Remboursable',
                description: 'Choisissez comment les transactions par carte doivent être créées. Les nouvelles transactions suivront ces règles.',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: 'Toujours remboursable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: 'Toujours remboursé aux employés',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: 'Toujours non remboursable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: 'Jamais remboursé aux employés',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: 'Remboursable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: 'Le plus souvent remboursé aux employés',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: 'Non remboursable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: 'Parfois remboursé aux employés',
            },
            assign: 'Assigner',
            assignCard: 'Assigner une carte',
            findCompanyCard: 'Trouver une carte d’entreprise',
            cardNumber: 'Numéro de carte',
            commercialFeed: 'Flux commercial',
            feedName: (feedName: string) => `Cartes ${feedName}`,
            directFeed: 'Flux direct',
            whoNeedsCardAssigned: 'Qui doit se voir assigner une carte ?',
            chooseTheCardholder: 'Choisir le titulaire de la carte',
            pleaseSelectACardholder: 'Veuillez sélectionner un titulaire de carte pour continuer',
            chooseCard: 'Choisir une carte',
            chooseCardFor: (assignee: string) =>
                `Choisissez une carte pour <strong>${assignee}</strong>. Vous ne trouvez pas la carte que vous cherchez ? <concierge-link>Dites-le-nous.</concierge-link>`,
            noActiveCards: 'Aucune carte active dans ce flux',
            somethingMightBeBroken:
                '<muted-text><centered-text>Ou quelque chose est peut-être cassé. Dans tous les cas, si vous avez des questions, il vous suffit de <concierge-link>contacter Concierge</concierge-link>.</centered-text></muted-text>',
            chooseTransactionStartDate: 'Choisissez une date de début de transaction',
            startDateDescription: 'Choisissez votre date de début d’importation. Nous synchroniserons toutes les transactions à partir de cette date.',
            editStartDateDescription:
                'Choisissez une nouvelle date de début de transaction. Nous synchroniserons toutes les transactions à partir de cette date, en excluant celles que nous avons déjà importées.',
            bulkEditStartDateDescription:
                'Choisissez une date de début de transaction pour toutes les cartes sélectionnées. Nous synchroniserons les transactions à partir de cette date, en excluant celles que nous avons déjà importées.',
            bulkStartDateUpdated: 'Date de début de transaction mise à jour',
            fromTheBeginning: 'Depuis le début',
            customStartDate: 'Date de début personnalisée',
            customCloseDate: 'Date de clôture personnalisée',
            letsDoubleCheck: 'Vérifions une seconde fois que tout est correct.',
            confirmationDescription: 'Nous allons commencer à importer les transactions immédiatement.',
            card: 'Carte',
            cardName: 'Nom de la carte',
            brokenConnectionError:
                '<rbr>La connexion du flux de cartes est interrompue. Veuillez <a href="#">vous connecter à votre banque</a> afin que nous puissions rétablir la connexion.</rbr>',
            assignedCard: (assignee: string, link: string) => `a assigné ${assignee} à ${link} ! Les transactions importées apparaîtront dans cette discussion.`,
            companyCard: 'carte entreprise',
            chooseCardFeed: 'Choisir le flux de carte',
            ukRegulation:
                'Expensify Limited agit en tant qu’agent de Plaid Financial Ltd., établissement de paiement agréé et réglementé par la Financial Conduct Authority en vertu du Payment Services Regulations 2017 (numéro de référence de l’entreprise : 804718). Plaid vous fournit, par l’intermédiaire d’Expensify Limited en tant que son agent, des services réglementés d’information sur les comptes.',
            deletedFeed: 'Flux supprimé',
            assignCardFailedError: 'L’assignation de la carte a échoué.',
            unassignCardFailedError: 'L’annulation de l’assignation de la carte a échoué.',
            cardAlreadyAssignedError: 'Cette carte est déjà assignée à un utilisateur dans un autre espace de travail.',
            importTransactions: {
                title: 'Importer des transactions depuis un fichier',
                description: 'Veuillez ajuster les paramètres de votre fichier qui seront appliqués lors de l’importation.',
                cardDisplayName: 'Nom d’affichage de la carte',
                currency: 'Devise',
                transactionsAreReimbursable: 'Les transactions sont remboursables',
                flipAmountSign: 'Inverser le signe du montant',
                importButton: 'Importer des transactions',
            },
            assignNewCards: {title: 'Assigner de nouvelles cartes', description: 'Obtenez les dernières cartes à assigner depuis votre banque'},
            unavailableCard: 'Carte indisponible',
        },
        expensifyCard: {
            issueAndManageCards: 'Émettre et gérer vos Cartes Expensify',
            getStartedIssuing: 'Commencez par émettre votre première carte virtuelle ou physique.',
            verificationInProgress: 'Vérification en cours...',
            verifyingTheDetails: 'Nous vérifions quelques détails. Concierge vous informera lorsque les Cartes Expensify seront prêtes à être émises.',
            disclaimer:
                'La carte commerciale Visa® Expensify est émise par The Bancorp Bank, N.A., membre de la FDIC, conformément à une licence de Visa U.S.A. Inc. et ne peut pas être utilisée chez tous les commerçants qui acceptent les cartes Visa. Apple® et le logo Apple® sont des marques d’Apple Inc., déposées aux États-Unis et dans d’autres pays. App Store est une marque de service d’Apple Inc. Google Play et le logo Google Play sont des marques de Google LLC.',
            euUkDisclaimer:
                'Les cartes fournies aux résidents de l’EEE sont émises par Transact Payments Malta Limited et les cartes fournies aux résidents du Royaume-Uni sont émises par Transact Payments Limited en vertu d’une licence accordée par Visa Europe Limited. Transact Payments Malta Limited est dûment autorisée et réglementée par la Malta Financial Services Authority en tant qu’institution financière au titre du Financial Institution Act 1994. Numéro d’enregistrement C 91879. Transact Payments Limited est autorisée et réglementée par la Gibraltar Financial Service Commission.',
            issueCard: 'Émettre une carte',
            findCard: 'Trouver la carte',
            newCard: 'Nouvelle carte',
            name: 'Nom',
            statusPendingOrder: 'Commande en attente',
            statusShipped: 'Expédiée',
            statusActive: 'Active',
            statusInactive: 'Inactive',
            lastFour: '4 derniers',
            limit: 'Limite',
            currentBalance: 'Solde actuel',
            currentBalanceDescription: 'Le solde actuel est la somme de toutes les transactions Carte Expensify comptabilisées depuis la dernière date de règlement.',
            balanceWillBeSettledOn: (settlementDate: string) => `Le solde sera réglé le ${settlementDate}`,
            settleBalance: 'Régler le solde',
            settleBalanceConfirmationTitle: 'Régler le solde ?',
            settleBalanceConfirmationPrompt:
                'Cela réglera votre solde actuel le prochain jour ouvrable. Une fois l’opération réussie, le montant sera de nouveau ajouté à votre limite restante.',
            cardLimit: 'Plafond de carte',
            remaining: 'Restant',
            remainingLimit: 'Plafond restant',
            requestLimitIncrease: 'Demander une augmentation de la limite',
            remainingLimitDescription:
                'Nous prenons en compte plusieurs facteurs pour calculer votre plafond restant : votre ancienneté en tant que client, les informations liées à votre entreprise fournies lors de l’inscription et la trésorerie disponible sur votre compte bancaire professionnel. Votre plafond restant peut fluctuer quotidiennement.',
            earnedCashback: 'Remise en argent',
            earnedCashbackDescription: 'Le solde de remise en argent est basé sur les dépenses mensuelles réglées effectuées avec la Carte Expensify dans votre espace de travail.',
            issueNewCard: 'Émettre une nouvelle carte',
            finishSetup: 'Terminer la configuration',
            chooseBankAccount: 'Choisir un compte bancaire',
            chooseExistingBank: 'Choisissez un compte bancaire professionnel existant pour régler le solde de votre Carte Expensify ou ajoutez un nouveau compte bancaire',
            chooseExistingBankForTravelBilling:
                'Choisissez un compte bancaire professionnel existant pour payer votre solde de facturation de voyage consolidée, ou ajoutez un nouveau compte bancaire',
            accountEndingIn: 'Compte se terminant par',
            addNewBankAccount: 'Ajouter un nouveau compte bancaire',
            settlementAccount: 'Compte de règlement',
            settlementAccountDescription: 'Choisissez un compte pour payer le solde de votre Carte Expensify.',
            settlementAccountInfo: (reconciliationAccountSettingsLink: string, accountNumber: string) =>
                `Assurez-vous que ce compte correspond à votre <a href="${reconciliationAccountSettingsLink}">Compte de rapprochement</a> (${accountNumber}) afin que le rapprochement continu fonctionne correctement.`,
            settlementFrequency: 'Fréquence de règlement',
            settlementFrequencyDescription: 'Choisissez la fréquence à laquelle vous réglerez le solde de votre Carte Expensify.',
            settlementFrequencyInfo:
                'Si vous souhaitez passer à un règlement mensuel, vous devrez connecter votre compte bancaire via Plaid et disposer d’un historique de solde positif sur 90 jours.',
            monthlySettlementDate: (date: string) => `Les règlements des Cartes Expensify auront lieu le ${date} de chaque mois.`,
            applyCashbackToBill: 'Appliquer le cashback à ma facture Expensify',
            applyCashbackToBillDescription: 'Le cashback de la carte Expensify sera utilisé pour le paiement de votre facture Expensify.',
            frequency: {
                daily: 'Quotidien',
                monthly: 'Mensuel',
            },
            cardDetails: 'Détails de la carte',
            virtual: 'Virtuelle',
            physical: 'Physique',
            deactivate: 'Désactiver la carte',
            changeCardLimit: 'Modifier la limite de carte',
            changeLimit: 'Modifier la limite',
            smartLimitWarning: (limit: number | string) =>
                `Si vous modifiez le plafond de cette carte à ${limit}, les nouvelles transactions seront refusées jusqu’à ce que vous approuviez plus de dépenses sur la carte.`,
            monthlyLimitWarning: (limit: number | string) => `Si vous modifiez la limite de cette carte à ${limit}, les nouvelles transactions seront refusées jusqu’au mois prochain.`,
            fixedLimitWarning: (limit: number | string) => `Si vous modifiez le plafond de cette carte à ${limit}, les nouvelles transactions seront refusées.`,
            changeCardLimitType: 'Modifier le type de limite de carte',
            changeLimitType: 'Modifier le type de limite',
            changeCardSmartLimitTypeWarning: (limit: number | string) =>
                `Si vous changez le type de plafond de cette carte en Plafond intelligent, les nouvelles transactions seront refusées, car la limite non approuvée de ${limit} a déjà été atteinte.`,
            changeCardMonthlyLimitTypeWarning: (limit: number | string) =>
                `Si vous changez le type de plafond de cette carte en Mensuel, les nouvelles transactions seront refusées, car le plafond mensuel de ${limit} a déjà été atteint.`,
            addShippingDetails: 'Ajouter les détails de livraison',
            addPersonalDetails: 'Ajouter les informations personnelles',
            issuedCard: (assignee: string) => `a émis une Carte Expensify à ${assignee} ! La carte arrivera dans 2 à 3 jours ouvrés.`,
            issuedCardNoShippingDetails: (assignee: string) => `a émis une Carte Expensify à ${assignee} ! La carte sera expédiée une fois les informations de livraison confirmées.`,
            issuedCardVirtual: (assignee: string, link: string) => `a attribué une Carte Expensify virtuelle à ${assignee} ! Le ${link} peut être utilisé immédiatement.`,
            addedShippingDetails: (assignee: string) => `${assignee} a ajouté les informations de livraison. La Carte Expensify arrivera sous 2 à 3 jours ouvrés.`,
            replacedCard: (assignee: string) => `${assignee} a remplacé sa Carte Expensify. La nouvelle carte arrivera sous 2 à 3 jours ouvrés.`,
            replacedVirtualCard: (assignee: string, link: string) => `${assignee} a remplacé sa Carte Expensify virtuelle ! Le ${link} peut être utilisé immédiatement.`,
            card: 'carte',
            replacementCard: 'carte de remplacement',
            verifyingHeader: 'Vérification',
            bankAccountVerifiedHeader: 'Compte bancaire vérifié',
            verifyingBankAccount: 'Vérification du compte bancaire...',
            verifyingBankAccountDescription: 'Veuillez patienter pendant que nous confirmons que ce compte peut être utilisé pour émettre des Cartes Expensify.',
            bankAccountVerified: 'Compte bancaire vérifié !',
            bankAccountVerifiedDescription: 'Vous pouvez maintenant émettre des Cartes Expensify aux membres de votre espace de travail.',
            oneMoreStep: 'Encore une étape…',
            oneMoreStepDescription: 'Il semble que nous devions vérifier votre compte bancaire manuellement. Rendez-vous dans Concierge, où vos instructions vous attendent.',
            gotIt: 'Compris',
            goToConcierge: 'Aller à Concierge',
            exportAsCSV: 'Exporter en CSV',
            csvColumnType: 'Type',
            csvColumnLimitType: 'Type de limite',
            csvColumnLimit: 'Limite',
            noCardFeedsAvailable: 'Aucun flux de carte disponible',
            noCardFeedsAvailableDescription: 'Aucun flux de carte n’est disponible pour cet espace de travail.',
        },
        categories: {
            deleteCategories: 'Supprimer des catégories',
            deleteCategoriesPrompt: 'Voulez-vous vraiment supprimer ces catégories ?',
            deleteCategory: 'Supprimer la catégorie',
            deleteCategoryPrompt: 'Voulez-vous vraiment supprimer cette catégorie ?',
            disableCategories: 'Désactiver les catégories',
            disableCategory: 'Désactiver la catégorie',
            enableCategories: 'Activer les catégories',
            enableCategory: 'Activer la catégorie',
            defaultSpendCategories: 'Catégories de dépenses par défaut',
            spendCategoriesDescription: 'Personnalisez la façon dont les dépenses des commerçants sont catégorisées pour les transactions par carte de crédit et les reçus numérisés.',
            deleteFailureMessage: "Une erreur s'est produite lors de la suppression de la catégorie, veuillez réessayer",
            categoryName: 'Nom de la catégorie',
            requiresCategory: 'Les membres doivent catégoriser toutes les dépenses',
            autoCategorizeNewExpenses: 'Catégoriser automatiquement les nouvelles dépenses',
            enableAtLeastOneCategory: 'Veuillez activer au moins une catégorie.',
            showCategoryGLCodes: 'Afficher les codes de grand livre lors de la catégorisation des dépenses',
            needCategoryForExportToIntegration: (connectionName: string) => `Toutes les dépenses doivent être catégorisées afin de pouvoir être exportées vers ${connectionName}.`,
            subtitle: 'Obtenez une meilleure vue d’ensemble de l’endroit où l’argent est dépensé. Utilisez nos catégories par défaut ou ajoutez les vôtres.',
            emptyCategories: {
                title: 'Aucune catégorie pour le moment',
                subtitle: 'Ajoutez une catégorie pour organiser vos dépenses.',
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Vos catégories sont actuellement importées depuis une connexion comptable.${canManage ? ` Rendez-vous dans la section <a href="${accountingPageURL}">comptabilité</a> pour effectuer des modifications.` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: 'Une erreur s’est produite lors de la mise à jour de la catégorie, veuillez réessayer.',
            createFailureMessage: 'Une erreur s’est produite lors de la création de la catégorie, veuillez réessayer.',
            addCategory: 'Ajouter une catégorie',
            createCategoryFromSearch: (categoryName: string) => `Créer la catégorie « ${categoryName} »`,
            availableToMember: (memberName: string) => `Disponible pour ${memberName}`,
            notAvailableToMember: (memberName: string) => `Non disponible pour ${memberName}`,
            editCategory: 'Modifier la catégorie',
            editCategories: 'Modifier les catégories',
            findCategory: 'Rechercher une catégorie',
            categoryRequiredError: 'Le nom de la catégorie est obligatoire',
            existingCategoryError: 'Une catégorie portant ce nom existe déjà',
            invalidCategoryName: 'Nom de catégorie invalide',
            importedFromAccountingSoftware: 'Les catégories ci-dessous sont importées depuis votre',
            payrollCode: 'Code de paie',
            updatePayrollCodeFailureMessage: 'Une erreur s’est produite lors de la mise à jour du code de paie, veuillez réessayer',
            glCode: 'Code de grand livre',
            updateGLCodeFailureMessage: "Une erreur s'est produite lors de la mise à jour du code GL, veuillez réessayer.",
            importCategories: 'Importer des catégories',
            cannotDeleteOrDisableAllCategories: {
                title: 'Impossible de supprimer ou de désactiver toutes les catégories',
                description: `Au moins une catégorie doit rester activée, car votre espace de travail exige des catégories.`,
            },
            visibleTo: 'Visible pour',
            editVisibility: 'Modifier la visibilité',
            membersCount: ({count}: {count: number}) => ({
                one: '1 membre',
                other: `${count} membres`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) => `Choisissez quels membres peuvent utiliser la catégorie ${categoryName} lors de la soumission de dépenses.`,
            bulkVisibleToDescription: 'Choisissez quels membres peuvent utiliser ces catégories lors de la soumission de dépenses.',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `Impossible de désactiver ${categoryName}`,
                bulkTitle: 'Impossible de désactiver ces catégories',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `Impossible de retirer l’accès à ${categoryName}`,
                bulkRemoveAccessTitle: 'Impossible de supprimer l’accès à ces catégories',
                description: ({count}: {count: number}) => ({
                    one: '1 membre n’aurait plus aucune catégorie à sélectionner. Mettez à jour la visibilité de ses catégories, puis réessayez :',
                    other: `${count} membres se retrouveraient sans aucune catégorie à choisir. Mettez à jour la visibilité de leurs catégories, puis réessayez :`,
                }),
                andMore: ({count}: {count: number}) => `et ${count} de plus`,
            },
        },
        moreFeatures: {
            subtitle:
                'Utilisez les commutateurs ci-dessous pour activer davantage de fonctionnalités à mesure que vous grandissez. Chaque fonctionnalité apparaîtra dans le menu de navigation pour une personnalisation plus approfondie.',
            spendSection: {
                title: 'Dépense',
                subtitle: 'Activez des fonctionnalités qui vous aident à faire grandir votre équipe.',
            },
            manageSection: {
                title: 'Gérer',
                subtitle: 'Ajoutez des contrôles qui aident à maintenir les dépenses dans les limites du budget.',
            },
            earnSection: {
                title: 'Gagner',
                subtitle: 'Optimisez vos revenus et soyez payé plus rapidement.',
            },
            organizeSection: {
                title: 'Organiser',
                subtitle: 'Regroupez et analysez les dépenses, enregistrez chaque taxe payée.',
            },
            distanceRates: {
                title: 'Taux de distance',
                subtitle: 'Ajoutez, mettez à jour et appliquez les taux.',
                commuterExclusionsOnTitle: 'Les exclusions de trajet domicile-travail sont activées',
                disableLockedByCommuterExclusionsPrompt:
                    'Pour désactiver les taux de distance, commencez par définir Exclure les trajets domicile-travail sur « Ne pas exclure les trajets domicile-travail ».',
            },
            perDiem: {
                title: 'Indemnité journalière',
                subtitle: 'Définissez des indemnités journalières pour contrôler les dépenses quotidiennes des employés.',
            },
            travel: {
                title: 'Déplacements',
                subtitle: 'Réservez, gérez et rapprochez tous vos déplacements professionnels.',
                disableTravelTitle: 'Désactivez d’abord la facturation de voyage consolidée',
                disableTravelPrompt: 'La facturation de voyage consolidée est activée pour cet espace de travail. Désactivez-la avant de pouvoir désactiver Travel.',
                disableTravelButton: 'Accéder aux paramètres de voyage',
                getStarted: {
                    title: 'Commencez avec Expensify Travel',
                    subtitle: 'Nous avons simplement besoin de quelques informations supplémentaires sur votre entreprise, puis vous serez prêt à décoller.',
                    ctaText: 'C’est parti',
                },
                reviewingRequest: {
                    title: 'Faites vos valises, nous avons bien reçu votre demande...',
                    subtitle: 'Nous examinons actuellement votre demande d’activation d’Expensify Travel. Ne vous inquiétez pas, nous vous informerons lorsqu’il sera prêt.',
                    ctaText: 'Demande envoyée',
                },
                bookOrManageYourTrip: {
                    title: 'Réservation de voyage',
                    subtitle: 'Félicitations ! Vous êtes prêt à réserver et gérer des voyages dans cet espace de travail.',
                    ctaText: 'Gérer les déplacements',
                },
                settings: {
                    autoAddTripName: {
                        title: 'Ajouter des noms de voyage aux dépenses',
                        subtitle: 'Ajouter automatiquement les noms de voyage aux descriptions des dépenses pour les voyages réservés dans Expensify.',
                    },
                    codingSync: {
                        title: 'Synchroniser le codage avec Expensify Travel',
                        subtitle:
                            'Envoyez les catégories, tags et champs de note de frais de cet espace de travail vers Expensify Travel pour que les voyageurs y répondent au moment de la réservation.',
                    },
                },
                travelBilling: {
                    travelBookingSection: {
                        title: 'Réservation de voyage',
                        subtitle: 'Félicitations ! Vous êtes prêt à réserver et gérer des voyages sur cet espace de travail.',
                        manageTravelLabel: 'Gérer les déplacements',
                    },
                    travelBillingSection: {
                        title: 'Facturation de voyages consolidée',
                        subtitle: 'Centralisez toutes les dépenses de voyage dans une facture mensuelle au lieu de payer au moment de l’achat.',
                        learnHow: 'Découvrez comment.',
                        subsections: {
                            currentTravelSpendLabel: 'Dépenses de voyage actuelles',
                            currentTravelSpendPaymentQueued: (amount: string) => `Le paiement de ${amount} est en file d’attente et sera traité bientôt.`,
                            currentTravelSpendInvoiceQueued: 'Une nouvelle facture pour vos dépenses de voyage sera créée et vous sera envoyée bientôt.',
                            currentTravelSpendInvoicePending: (amount: string) => `Une facture de ${amount} a été envoyée et est en attente de paiement.`,
                            currentTravelSpendCta: 'Payer le solde',
                            viewOnSpend: 'Voir dans Dépenses',
                            currentTravelLimitLabel: 'Plafond de déplacement actuel',
                            settlementAccountLabel: 'Compte de règlement',
                            settlementFrequencyLabel: 'Fréquence de règlement',
                            settlementFrequencyDescription:
                                'Fréquence à laquelle Expensify prélèvera sur votre compte bancaire professionnel pour régler les transactions récentes d’Expensify Travel.',
                            monthlySpendLimitLabel: 'Limite de dépenses mensuelle par membre',
                            monthlySpendLimitDescription: 'Le montant maximum que chaque membre peut dépenser en déplacements par mois.',
                            reduceLimitTitle: 'Réduire la limite de dépenses de voyage ?',
                            reduceLimitWarning:
                                'Si vous réduisez la limite, les membres ayant déjà dépensé plus que ce montant ne pourront pas effectuer de nouvelles réservations de voyage avant le mois prochain.',
                            provisioningError:
                                'Nous n’avons pas pu configurer certains membres de votre espace de travail pour la facturation de voyage consolidée. Veuillez réessayer plus tard ou contacter Concierge pour obtenir de l’aide.',
                            sendInvoiceNowCta: 'Envoyer la facture maintenant',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) =>
                                `Le plafond de dépenses mensuel par membre ne peut pas dépasser le plafond de voyage actuel de ${travelLimit}.`,
                        },
                        setUpNewFeed: 'Configurer un nouveau flux de voyage',
                        feedSelectorIntro:
                            'Votre organisation dispose déjà d’un flux de facturation de voyage consolidée configuré. Sélectionnez-le pour conserver les dépenses de voyage de cet espace de travail sur la même facture mensuelle.',
                    },
                    disableModal: {
                        title: 'Désactiver la facturation voyage consolidée ?',
                        body: "Les prochaines réservations d'hôtel et de location de voiture devront peut-être être réservées à nouveau avec un autre mode de paiement pour éviter une annulation.",
                        confirm: 'Désactiver',
                    },
                    outstandingBalanceModal: {
                        title: 'Impossible de désactiver la facturation de voyages consolidée',
                        body: 'Vous avez encore un solde de voyage impayé. Veuillez d’abord régler ce solde.',
                        confirm: 'Compris',
                    },
                    payBalanceModal: {
                        title: (amount: string) => `Régler le solde de ${amount} ?`,
                        body: 'Le paiement sera mis en file d’attente et traité peu après. Cette action ne peut plus être annulée une fois lancée.',
                    },
                    exportToPDF: 'Exporter en PDF',
                    exportToCSV: 'Exporter en CSV',
                    selectDateRangeError: 'Veuillez sélectionner une plage de dates à exporter',
                    invalidDateRangeError: 'La date de début doit être antérieure à la date de fin',
                    enabled: 'Facturation de voyage consolidée activée !',
                    enabledDescription: 'Toutes les dépenses de voyage sur cet espace de travail seront désormais centralisées dans une facture mensuelle.',
                    sendInvoiceModal: {
                        title: (amount: string) => `Envoyer la facture de ${amount} ?`,
                        body: 'Nous créerons une facture pour vos dépenses de voyage actuelles. Votre plafond de voyage est à nouveau disponible une fois la facture payée.',
                    },
                },
                personalDetailsDescription: 'Pour pouvoir réserver un voyage, veuillez saisir votre nom légal tel qu’il apparaît sur votre pièce d’identité délivrée par le gouvernement.',
            },
            expensifyCard: {
                title: 'Carte Expensify',
                subtitle: 'Obtenez une vision claire et un contrôle sur les dépenses.',
                disableCardTitle: 'Désactiver la Carte Expensify',
                disableCardPrompt: 'Vous ne pouvez pas désactiver la Carte Expensify car elle est déjà en cours d’utilisation. Contactez Concierge pour connaître les prochaines étapes.',
                disableCardButton: 'Discuter avec Concierge',
                feed: {
                    title: 'Obtenir la Carte Expensify',
                    subTitle: 'Rationalisez les dépenses de votre entreprise et économisez jusqu’à 50 % sur votre facture Expensify, plus :',
                    features: {
                        cashBack: 'Cashback sur chaque achat aux États-Unis',
                        unlimited: 'Cartes virtuelles illimitées',
                        spend: 'Contrôles de dépenses et limites personnalisées',
                    },
                    ctaTitle: 'Émettre une nouvelle carte',
                    existingFeedTitle: 'Gérer vos Cartes Expensify',
                    viewCards: 'Voir les cartes',
                },
            },
            companyCards: {
                title: 'Cartes d’entreprise',
                subtitle: 'Connectez les cartes que vous avez déjà.',
                feed: {
                    title: 'Utilisez vos propres cartes (BYOC)',
                    subtitle: 'Liez les cartes que vous avez déjà pour l’importation automatique des transactions, la correspondance des reçus et la réconciliation.',
                    features: {
                        support: 'Connectez des cartes de plus de 10 000 banques',
                        assignCards: 'Liez les cartes existantes de votre équipe',
                        automaticImport: 'Nous importerons automatiquement les transactions',
                    },
                },
                bankConnectionError: 'Problème de connexion bancaire',
                connectWithPlaid: 'se connecter via Plaid',
                connectWithExpensifyCard: 'essayez la Carte Expensify.',
                bankConnectionDescription: `Veuillez essayer d’ajouter vos cartes à nouveau. Sinon, vous pouvez`,
                disableCardTitle: 'Désactiver les cartes d’entreprise',
                disableCardPrompt:
                    'Vous ne pouvez pas désactiver les cartes d’entreprise, car cette fonctionnalité est en cours d’utilisation. Contactez Concierge pour connaître les prochaines étapes.',
                disableCardButton: 'Discuter avec Concierge',
                cardDetails: 'Détails de la carte',
                cardNumber: 'Numéro de carte',
                cardholder: 'Titulaire de la carte',
                cardName: 'Nom de la carte',
                allCards: 'Toutes les cartes',
                assignedCards: 'Assigné',
                unassignedCards: 'Non assigné',
                matchesLastFourDigitsOnly: 'Correspond uniquement aux 4 derniers chiffres',
                integrationExport: (integration: string, type?: string) => (integration && type ? `exportation ${integration} ${type.toLowerCase()}` : `Export ${integration}`),
                integrationExportTitle: (integration: string, exportPageLink?: string) =>
                    `Choisissez le compte ${integration} vers lequel les transactions doivent être exportées.${exportPageLink ? ` Sélectionnez une autre <a href="${exportPageLink}">option d’exportation</a> pour modifier les comptes disponibles.` : ''}`,
                lastUpdated: 'Dernière mise à jour',
                transactionStartDate: 'Date de début de la transaction',
                bulkUpdateTransactionStartDate: 'Mettre à jour la date de début de la transaction',
                updateCard: 'Mettre à jour la carte',
                unassignCard: 'Retirer l’assignation de la carte',
                unassignCards: 'Retirer l’assignation des cartes',
                unassign: "Retirer l'assignation",
                unassignCardDescription: (transactionsUrl: string) =>
                    `Retirer l'assignation de cette carte supprimera définitivement toutes ses <a href="${transactionsUrl}">transactions non soumises</a>, y compris les transactions non déclarées et celles figurant sur des brouillons de notes de frais. Cette action est irréversible.`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `Retirer l'assignation supprimera définitivement toutes les <a href="${transactionsUrl}">transactions non soumises</a> des cartes sélectionnées, y compris les transactions non déclarées et celles figurant sur des brouillons de notes de frais. Cette action est irréversible.`,
                removeCard: 'Supprimer la carte',
                remove: 'Supprimer',
                removeCardDescription: (transactionsUrl: string) =>
                    `La suppression de cette carte effacera définitivement toutes ses <a href="${transactionsUrl}">transactions non soumises</a>, y compris les transactions non déclarées et celles figurant sur des brouillons de notes de frais. Cette action est irréversible.`,
                assignCard: 'Assigner une carte',
                cardFeedName: 'Nom du flux de carte',
                cardFeedNameDescription: 'Donnez au flux de carte un nom unique afin de pouvoir le distinguer des autres.',
                cardFeedTransaction: 'Supprimer les transactions',
                cardFeedTransactionDescription: 'Choisissez si les titulaires de carte peuvent supprimer des transactions de carte. Les nouvelles transactions suivront ces règles.',
                cardFeedRestrictDeletingTransaction: 'Restreindre la suppression des transactions',
                cardFeedAllowDeletingTransaction: 'Autoriser la suppression des transactions',
                removeCardFeed: 'Supprimer le flux de cartes',
                removeCardFeedTitle: (feedName: string) => `Supprimer le flux ${feedName}`,
                removeCardFeedDescription: 'Voulez-vous vraiment supprimer ce flux de cartes ? Cela retirera l’assignation de toutes les cartes et supprimera les transactions non soumises.',
                error: {
                    feedNameRequired: 'Le nom du flux de carte est obligatoire',
                    statementCloseDateRequired: 'Veuillez sélectionner une date de clôture de relevé.',
                },
                corporate: 'Restreindre la suppression des transactions',
                personal: 'Autoriser les titulaires de carte à supprimer des transactions',
                setFeedNameDescription: 'Donnez au flux de cartes un nom unique afin de pouvoir le distinguer des autres',
                setTransactionLiabilityDescription:
                    'S’applique uniquement aux nouvelles transactions. Les administrateurs peuvent supprimer des transactions lorsque ce paramètre est désactivé.',
                emptyAddedFeedTitle: 'Aucune carte dans ce flux',
                emptyAddedFeedDescription: 'Assurez-vous qu’il y a des cartes dans le flux de cartes de votre banque.',
                pendingFeedTitle: `Nous examinons votre demande...`,
                pendingFeedDescription: `Nous examinons actuellement les détails de votre flux. Une fois cela terminé, nous vous contacterons via`,
                pendingBankTitle: 'Vérifiez la fenêtre de votre navigateur',
                pendingBankDescription: (bankName: string) => `Veuillez vous connecter à ${bankName} via la fenêtre de navigateur qui vient de s’ouvrir. Si aucune ne s’est ouverte,`,
                pendingBankLink: 'cliquez ici s’il vous plaît',
                giveItNameInstruction: 'Donnez à la carte un nom qui la distingue des autres.',
                updating: 'Mise à jour...',
                neverUpdated: 'Jamais',
                noAccountsFound: 'Aucun compte trouvé',
                defaultCard: 'Carte par défaut',
                downgradeTitle: `Impossible de rétrograder l’espace de travail`,
                downgradeSubTitle: `Cet espace de travail ne peut pas être rétrogradé, car plusieurs flux de cartes sont connectés (hors Cartes Expensify). Veuillez <a href="#">ne garder qu’un seul flux de cartes</a> pour continuer.`,
                noAccountsFoundDescription: (connection: string) => `Veuillez ajouter le compte dans ${connection} et synchroniser à nouveau la connexion`,
                expensifyCardBannerTitle: 'Obtenir la Carte Expensify',
                expensifyCardBannerSubtitle:
                    'Profitez de remises en argent sur chaque achat aux États-Unis, jusqu’à 50 % de réduction sur votre facture Expensify, de cartes virtuelles illimitées et bien plus encore.',
                expensifyCardBannerLearnMoreButton: 'En savoir plus',
                statementCloseDateTitle: 'Date de clôture du relevé',
                statementCloseDateDescription: 'Indiquez-nous la date de clôture de votre relevé de carte, et nous créerons un relevé correspondant dans Expensify.',
                exportAccount: 'Exporter le compte',
            },
            workflows: {
                title: 'Workflows',
                subtitle: 'Configurez comment les dépenses sont approuvées et payées.',
                disableApprovalPrompt:
                    'Les Cartes Expensify de cet espace de travail dépendent actuellement de l’approbation pour définir leurs Smart Limits. Veuillez modifier les types de limite de toutes les Cartes Expensify avec Smart Limits avant de désactiver les approbations.',
            },
            invoices: {
                title: 'Factures',
                subtitle: 'Envoyez et recevez des factures.',
            },
            categories: {
                title: 'Catégories',
                subtitle: 'Suivez et organisez les dépenses.',
            },
            tags: {
                title: 'Tags',
                subtitle: 'Classifiez les coûts et suivez les dépenses refacturables.',
            },
            taxes: {
                title: 'Taxes',
                subtitle: 'Documentez et récupérez les taxes admissibles.',
            },
            reportFields: {
                title: 'Champs de note de frais',
                subtitle: 'Configurer des champs personnalisés pour les dépenses.',
            },
            connections: {
                title: 'Comptabilité',
                subtitle: 'Synchronisez votre plan comptable et plus encore.',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: 'Partenaires de reçus',
            },
            connectionsWarningModal: {
                featureEnabledTitle: 'Pas si vite…',
                featureEnabledText: 'Pour activer ou désactiver cette fonctionnalité, vous devez modifier vos paramètres d’import comptable.',
                manageSettings: 'Gérer les paramètres',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: 'Dissocier Uber',
                description: 'Voulez-vous vraiment déconnecter cette intégration ?',
            },
            workflowWarningModal: {
                featureEnabledTitle: 'Pas si vite…',
                featureEnabledText:
                    'Les Cartes Expensify de cet espace de travail s’appuient sur des workflows d’approbation pour définir leurs Limites intelligentes.\n\nVeuillez modifier les types de limite de toutes les cartes ayant des Limites intelligentes avant de désactiver les workflows.',
                confirmText: 'Aller aux cartes Expensify',
            },
            rules: {
                title: 'Règles',
                subtitle: 'Rendez les reçus obligatoires, signalez les dépenses élevées et plus encore.',
            },
            timeTracking: {
                title: 'Heure',
                subtitle: 'Définissez un taux horaire facturable pour le suivi du temps.',
                defaultHourlyRate: 'Taux horaire par défaut',
            },
            vendors: {
                title: 'Fournisseurs',
                subtitle: 'Faites correspondre les dépenses de carte aux fournisseurs importés depuis votre logiciel de comptabilité.',
                disabledTitle: 'Pas si vite...',
                disabledMessage: 'Pour activer ou désactiver cette fonctionnalité, vous devrez modifier vos paramètres d’importation comptable.',
            },
        },
        reports: {
            reportsCustomTitleExamples: 'Exemples :',
            customReportNamesSubtitle: `<muted-text>Personnalisez les titres de notes de frais à l’aide de nos <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">formules avancées</a>.</muted-text>`,
            customNameTitle: 'Titre de note de frais par défaut',
            customNameDescription: `Choisissez un nom personnalisé pour les notes de frais en utilisant nos <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">formules avancées</a>.`,
            customNameInputLabel: 'Nom',
            customNameEmailPhoneExample: 'E-mail ou téléphone du membre : {report:submit:from}',
            customNameStartDateExample: 'Date de début de la note de frais : {report:startdate}',
            customNameWorkspaceNameExample: "Nom de l'espace de travail : {report:workspacename}",
            customNameReportIDExample: 'ID de la note de frais : {report:id}',
            customNameTotalExample: 'Total : {report:total}.',
            preventMembersFromChangingCustomNamesTitle: 'Empêcher les membres de modifier les titres personnalisés des notes de frais',
        },
        reportFields: {
            addField: 'Ajouter un champ',
            delete: 'Supprimer le champ',
            deleteFields: 'Supprimer les champs',
            findReportField: 'Rechercher un champ de note de frais',
            deleteConfirmation: 'Voulez-vous vraiment supprimer ce champ de note de frais ?',
            deleteFieldsConfirmation: 'Voulez-vous vraiment supprimer ces champs de note de frais ?',
            emptyReportFields: {
                title: 'Aucun champ de note de frais pour le moment',
                subtitle: 'Ajoutez un champ personnalisé (texte, date ou liste déroulante) qui apparaît sur les notes de frais.',
            },
            subtitle: 'Les champs de note de frais s’appliquent à toutes les dépenses et peuvent être utiles lorsque vous souhaitez demander des informations supplémentaires.',
            disableReportFields: 'Désactiver les champs de note de frais',
            disableReportFieldsConfirmation: 'Êtes-vous sûr(e) ? Les champs de texte et de date seront supprimés, et les listes seront désactivées.',
            cannotDisableImportedReportFields: 'Les champs de note de frais importés depuis votre connexion comptable ne peuvent pas être désactivés.',
            importedFromAccountingSoftware: 'Les champs de note de frais ci-dessous sont importés depuis votre',
            textType: 'Texte',
            dateType: 'Date',
            dropdownType: 'Liste',
            formulaType: 'Formule',
            textAlternateText: 'Ajouter un champ pour la saisie de texte libre.',
            dateAlternateText: 'Ajouter un calendrier pour la sélection de la date.',
            dropdownAlternateText: 'Ajoutez une liste d’options parmi lesquelles choisir.',
            formulaAlternateText: 'Ajouter un champ de formule.',
            nameInputSubtitle: 'Choisissez un nom pour le champ de note de frais.',
            typeInputSubtitle: 'Choisissez le type de champ de note de frais à utiliser.',
            initialValueInputSubtitle: 'Saisissez une valeur de départ à afficher dans le champ de la note de frais.',
            listValuesInputSubtitle: 'Ces valeurs apparaîtront dans la liste déroulante de vos champs de note de frais. Les valeurs activées peuvent être sélectionnées par les membres.',
            listInputSubtitle: 'Ces valeurs apparaîtront dans la liste des champs de votre note de frais. Les valeurs activées peuvent être sélectionnées par les membres.',
            deleteValue: 'Supprimer la valeur',
            deleteValues: 'Supprimer les valeurs',
            disableValue: 'Désactiver la valeur',
            disableValues: 'Désactiver les valeurs',
            enableValue: 'Activer la valeur',
            enableValues: 'Activer les valeurs',
            emptyReportFieldsValues: {title: 'Pas encore de valeurs de liste', subtitle: 'Ajoutez des valeurs personnalisées à faire apparaître sur les notes de frais.'},
            deleteValuePrompt: 'Voulez-vous vraiment supprimer cette valeur de liste ?',
            deleteValuesPrompt: 'Voulez-vous vraiment supprimer ces valeurs de liste ?',
            listValueRequiredError: 'Veuillez saisir un nom de valeur de liste',
            existingListValueError: 'Une valeur de liste portant ce nom existe déjà',
            editValue: 'Modifier la valeur',
            listValues: 'Lister les valeurs',
            addValue: 'Ajouter une valeur',
            existingReportFieldNameError: 'Un champ de note de frais portant ce nom existe déjà',
            reportFieldNameRequiredError: 'Veuillez saisir un nom de champ de note de frais',
            reportFieldTypeRequiredError: 'Veuillez choisir un type de champ de note de frais',
            circularReferenceError: 'Ce champ ne peut pas faire référence à lui-même. Veuillez le mettre à jour.',
            unsupportedFormulaValueError: (value: string) => `Champ de formule ${value} non reconnu`,
            reportFieldInitialValueRequiredError: 'Veuillez choisir une valeur initiale pour le champ de note de frais',
            genericFailureMessage: 'Une erreur s’est produite lors de la mise à jour du champ de note de frais. Veuillez réessayer.',
        },
        invoiceFields: {
            subtitle: 'Les champs de facture peuvent être utiles lorsque vous souhaitez inclure des informations supplémentaires.',
            importedFromAccountingSoftware: 'Les champs de facture ci-dessous sont importés depuis votre',
            disableInvoiceFields: 'Désactiver les champs de facture',
            disableInvoiceFieldsConfirmation: 'Êtes-vous sûr ? Les champs de facture seront désactivés sur les factures.',
            delete: 'Supprimer le champ de facture',
            deleteConfirmation: 'Voulez-vous vraiment supprimer ce champ de facture ?',
            findInvoiceField: 'Trouver un champ de facture',
            nameInputSubtitle: 'Choisissez un nom pour le champ de facture.',
            typeInputSubtitle: 'Choisissez le type de champ de facture à utiliser.',
            initialValueInputSubtitle: 'Saisissez une valeur de départ à afficher dans le champ de facture.',
            listValuesInputSubtitle: 'Ces valeurs apparaîtront dans la liste déroulante du champ de facture. Les valeurs activées peuvent être sélectionnées par les membres.',
            listInputSubtitle: 'Ces valeurs apparaîtront dans la liste du champ de facture. Les valeurs activées peuvent être sélectionnées par les membres.',
            emptyInvoiceFieldsValues: {
                title: 'Aucune valeur de liste pour le moment',
                subtitle: 'Ajoutez des valeurs personnalisées à afficher sur les factures.',
            },
            existingInvoiceFieldNameError: 'Un champ de facture portant ce nom existe déjà',
            invoiceFieldNameRequiredError: 'Veuillez saisir un nom de champ de facture',
            invoiceFieldTypeRequiredError: 'Veuillez choisir un type de champ de facture',
            invoiceFieldInitialValueRequiredError: 'Veuillez choisir une valeur initiale de champ de facture',
            addField: 'Ajouter un champ',
        },
        vendors: {
            emptyTitle: 'Aucun fournisseur pour le moment',
            emptySubtitle: 'Les fournisseurs apparaîtront ici une fois la synchronisation comptable terminée.',
            findVendor: 'Trouver un fournisseur',
            managedInAccountingSoftware: 'Les fournisseurs sont gérés dans votre',
            enableVendor: 'Activer le fournisseur',
            enableVendors: 'Activer les fournisseurs',
            disableVendor: 'Désactiver le fournisseur',
            disableVendors: 'Désactiver les fournisseurs',
            updateFailureMessage: 'Une erreur s’est produite lors de la mise à jour du fournisseur, veuillez réessayer',
            externalID: 'ID externe',
            defaultVendorTooltipPrefix: 'Pour désactiver ce fournisseur, modifiez vos',
            accountingExportSettings: 'paramètres d’export comptable',
        },
        tags: {
            tagName: 'Nom du tag',
            requiresTag: 'Les membres doivent taguer toutes les dépenses',
            trackBillable: 'Suivre les dépenses facturables',
            customTagName: 'Nom de tag personnalisé',
            enableTag: 'Activer le tag',
            enableTags: 'Activer les tags',
            requireTag: 'Rendre le tag obligatoire',
            requireTags: 'Rendre les tags obligatoires',
            notRequireTags: 'Ne pas exiger',
            disableTag: 'Désactiver le tag',
            disableTags: 'Désactiver les tags',
            addTag: 'Ajouter un tag',
            editTag: 'Modifier le tag',
            editTags: 'Modifier les tags',
            findTag: 'Trouver un tag',
            subtitle: 'Les tags ajoutent des moyens plus détaillés de classer les coûts.',
            subtitleWithDependentTags: (importSpreadsheetLink: string, canReimport = true) =>
                `<muted-text>Les tags ajoutent des moyens plus détaillés de classer les coûts. Vous utilisez des <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">tags dépendants</a>.${canReimport ? ` Vous pouvez <a href="${importSpreadsheetLink}">réimporter une feuille de calcul</a> pour mettre à jour vos tags.` : ''}</muted-text>`,
            emptyTags: {
                title: 'Aucun tag pour le moment',
                subtitle: 'Ajoutez un tag pour suivre les projets, les lieux, les services et plus encore.',
                subtitleHTML: `<muted-text><centered-text>Ajoutez des tags pour suivre les projets, les emplacements, les services, et plus encore. <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">En savoir plus</a> sur le formatage des fichiers de tags pour l’importation.</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Vos tags sont actuellement importés depuis une connexion comptable.${canManage ? ` Rendez-vous dans la section <a href="${accountingPageURL}">comptabilité</a> pour effectuer des modifications.` : ''}</centered-text></muted-text>`,
            },
            deleteTag: 'Supprimer le tag',
            deleteTags: 'Supprimer les tags',
            deleteTagConfirmation: 'Voulez-vous vraiment supprimer ce tag ?',
            deleteTagsConfirmation: 'Êtes-vous sûr de vouloir supprimer ces tags ?',
            deleteFailureMessage: 'Une erreur s’est produite lors de la suppression du tag, veuillez réessayer',
            tagRequiredError: 'Le nom du tag est obligatoire',
            existingTagError: 'Un tag portant ce nom existe déjà',
            invalidTagNameError: 'Le nom du tag ne peut pas être 0. Veuillez choisir une autre valeur.',
            genericFailureMessage: 'Une erreur s’est produite lors de la mise à jour du tag, veuillez réessayer',
            importedFromAccountingSoftware: 'Les tags sont gérés dans votre',
            employeesSeeTagsAs: 'Les employés voient les tags comme',
            glCode: 'Code de grand livre',
            updateGLCodeFailureMessage: "Une erreur s'est produite lors de la mise à jour du code GL, veuillez réessayer.",
            tagRules: 'Règles de tags',
            approverDescription: 'Approbateur',
            importTags: 'Importer des tags',
            appendCustomTagList: 'Ajouter une liste de tags personnalisée',
            importTagsSupportingText: 'Codez vos dépenses avec un seul type de tag ou plusieurs.',
            configureMultiLevelTags: 'Configurez votre liste de tags pour le multi-niveau.',
            importMultiLevelTagsSupportingText: `Voici un aperçu de vos tags. Si tout semble correct, cliquez ci-dessous pour les importer.`,
            importMultiLevelTags: {
                firstRowTitle: 'La première ligne est le titre de chaque liste de tags',
                independentTags: 'Ce sont des tags indépendants',
                glAdjacentColumn: 'Il y a un code GL dans la colonne adjacente',
            },
            tagLevel: {
                singleLevel: 'Niveau unique de tags',
                multiLevel: 'Tags multi-niveaux',
            },
            switchSingleToMultiLevelTagWarning: {
                title: 'Changer les niveaux de tags',
                prompt1: 'Changer les niveaux de tag effacera tous les tags actuels.',
                prompt2: 'Nous vous suggérons d’abord de',
                prompt3: 'télécharger une sauvegarde',
                prompt4: 'en exportant vos tags.',
                prompt5: 'En savoir plus',
                prompt6: 'au sujet des niveaux de tags.',
            },
            overrideMultiTagWarning: {
                title: 'Importer des tags',
                prompt1: 'Êtes-vous sûr ?',
                prompt2: 'Les tags existants seront remplacés, mais vous pouvez',
                prompt3: 'télécharger une sauvegarde',
                prompt4: 'd’abord.',
            },
            importedTagsMessage: (columnCounts: number) =>
                `Nous avons trouvé *${columnCounts} colonnes* dans votre feuille de calcul. Sélectionnez *Nom* à côté de la colonne qui contient les noms des tags. Vous pouvez aussi sélectionner *Activé* à côté de la colonne qui définit le statut des tags.`,
            cannotDeleteOrDisableAllTags: {
                title: 'Impossible de supprimer ou de désactiver tous les tags',
                description: `Au moins un tag doit rester activé, car votre espace de travail requiert des tags.`,
            },
            cannotMakeAllTagsOptional: {
                title: 'Impossible de rendre tous les tags facultatifs',
                description: `Au moins un tag doit rester obligatoire, car les paramètres de votre espace de travail exigent des tags.`,
            },
            cannotMakeTagListRequired: {
                title: 'Impossible de rendre la liste de tags obligatoire',
                description: 'Vous pouvez uniquement rendre une liste de tags obligatoire si votre politique comporte plusieurs niveaux de tags configurés.',
            },
            tagCount: () => ({
                one: '1 tag',
                other: (count: number) => `${count} tags`,
            }),
            showTagGLCodes: 'Afficher les codes GL lors de la sélection d’un tag',
            showTagGLCodesSubtitle: 'Si un code GL n’est pas affiché, il n’est pas disponible pour ce tag dans votre système comptable.',
        },
        taxes: {
            subtitle: 'Ajoutez des noms de taxes, des taux et définissez des valeurs par défaut.',
            addRate: 'Ajouter un taux',
            workspaceDefault: 'Devise par défaut de l’espace de travail',
            foreignDefault: 'Devise étrangère par défaut',
            customTaxName: 'Nom de taxe personnalisé',
            value: 'Valeur',
            taxReclaimableOn: 'Taxe récupérable sur',
            taxRate: "Taux d'imposition",
            findTaxRate: 'Trouver le taux de taxe',
            error: {
                taxRateAlreadyExists: 'Ce nom de taxe est déjà utilisé',
                taxCodeAlreadyExists: 'Ce code taxe est déjà utilisé',
                valuePercentageRange: 'Veuillez saisir un pourcentage valide entre 0 et 100',
                customNameRequired: 'Le nom de taxe personnalisé est obligatoire',
                deleteFailureMessage: "Une erreur s'est produite lors de la suppression du taux de taxe. Veuillez réessayer ou demander de l'aide à Concierge.",
                updateFailureMessage: 'Une erreur s’est produite lors de la mise à jour du taux de taxe. Veuillez réessayer ou demander de l’aide à Concierge.',
                createFailureMessage: 'Une erreur s’est produite lors de la création du taux de taxe. Veuillez réessayer ou demander de l’aide à Concierge.',
                updateTaxClaimableFailureMessage: 'La partie récupérable doit être inférieure au montant du taux kilométrique',
            },
            deleteTaxConfirmation: 'Voulez-vous vraiment supprimer cette taxe ?',
            deleteMultipleTaxConfirmation: (taxAmount: number) => `Voulez-vous vraiment supprimer les taxes ${taxAmount} ?`,
            actions: {
                delete: 'Supprimer le taux',
                deleteMultiple: 'Supprimer les taux',
                enable: 'Activer le taux',
                disable: 'Désactiver le taux',
                enableTaxRates: () => ({
                    one: 'Activer le taux',
                    other: 'Activer les taux',
                }),
                disableTaxRates: () => ({
                    one: 'Désactiver le taux',
                    other: 'Désactiver les taux',
                }),
            },
            importedFromAccountingSoftware: 'Les taxes ci-dessous sont importées depuis votre',
            taxCode: 'Code fiscal',
            updateTaxCodeFailureMessage: 'Une erreur s’est produite lors de la mise à jour du code de taxe, veuillez réessayer',
            taxRates: 'Taux d’imposition',
        },
        duplicateWorkspace: {
            title: 'Nommez votre nouvel espace de travail',
            selectFeatures: 'Sélectionnez les fonctionnalités à copier',
            whichFeatures: 'Quelles fonctionnalités voulez-vous copier dans votre nouvel espace de travail ?',
            confirmDuplicate: 'Voulez-vous continuer ?',
            categories: 'catégories et vos règles de catégorisation automatique',
            reimbursementAccount: 'compte de remboursement',
            welcomeNote: 'Veuillez commencer à utiliser mon nouvel espace de travail',
            delayedSubmission: 'soumission retardée',
            merchantRules: 'Paramètres par défaut des dépenses',
            merchantRulesCount: () => ({
                one: '1 dépense par défaut',
                other: (count: number) => `${count} paramètres de dépenses par défaut`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}: {newWorkspaceName?: string; totalMembers?: number}) =>
                `Vous êtes sur le point de créer et de partager ${newWorkspaceName ?? ''} avec ${totalMembers ?? 0} membres de l’espace de travail d’origine.`,
            error: 'Une erreur s’est produite lors de la duplication de votre nouvel espace de travail. Veuillez réessayer.',
        },
        copyPolicySettings: {
            title: 'Copier les paramètres',
            error: 'Une erreur s’est produite lors de la copie des paramètres de l’espace de travail. Veuillez réessayer.',
            selectWorkspaces: {
                title: 'Sélectionner des espaces de travail',
                description: 'Choisissez les espaces de travail vers lesquels vous souhaitez copier les paramètres, puis sélectionnez les paramètres que vous souhaitez copier.',
                searchPlaceholder: 'Rechercher des espaces de travail',
            },
            selectSettings: {
                title: 'Sélectionner les fonctionnalités à copier',
                description: 'Sélectionnez les paramètres à écraser sur vos espaces de travail existants.',
                accountingMismatch: ({part}: {part: string}) =>
                    `Vous ne pouvez copier ${part} que si tous les espaces de travail utilisent le même système de comptabilité et la même connexion d’entreprise.`,
                travelAddressMismatch: 'Vous ne pouvez copier les voyages que si chaque espace de travail sélectionné dispose d’une adresse d’entreprise.',
                currencyBlockedByBankAccount:
                    'Vous ne pouvez copier la devise que si chaque espace de travail sélectionné avec un compte bancaire connecté utilise la devise de l’espace de travail source.',
            },
            confirmSettings: {
                title: 'Assurons-nous que tout est correct.',
                description: ({workspaceName}: {workspaceName: string}) =>
                    `Nous copierons les paramètres suivants de <strong>${workspaceName}</strong> vers les espaces de travail que vous avez indiqués`,
            },
            confirmWorkflows: {
                continue: 'Continuer sans membres',
                description: 'La copie d’espaces de travail sans membres ne copiera pas les workflows d’approbation. Les paramètres de soumission et de paiement seront tout de même copiés.',
            },
            confirmMembers: {
                title: 'Copier les membres',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `Êtes-vous sûr de vouloir remplacer les membres de ${targetWorkspaceName} par les membres de cet espace de travail ?`,
                    other: `Êtes-vous sûr de vouloir remplacer les membres de ${count} espaces de travail par les membres de cet espace de travail ?`,
                }),
            },
            progress: {
                copyInProgressTitle: 'Copie en cours...',
                copyInProgressDescription: 'Vous pouvez soit attendre la fin du processus, soit laisser Concierge vous prévenir lorsque ce sera terminé.',
                letMeKnowPrompt: 'Prévenez-moi quand ce sera fait',
                conciergeNotificationTitle: 'Concierge vous en informera',
                conciergeNotificationDescription: 'Une fois le processus terminé, Concierge vous enverra un message.',
                copyCompleted: 'Les paramètres de votre espace de travail ont été copiés.',
                copyFailedTitle: 'Échec de la copie',
            },
            upgrade: {
                title: 'Certaines fonctionnalités nécessitent un forfait Control',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) => `${workspaceName} utilise ${features}, qui nécessitent un forfait Control.

Pour apporter ces fonctionnalités à vos autres espaces de travail, mettez-les à niveau pour continuer.

Le forfait Control commence à 9 $ par Membre actif et par mois.`,
            },
        },
        emptyWorkspace: {
            title: 'Vous n’avez aucun espace de travail',
            subtitle: 'Suivez les reçus, remboursez les dépenses, gérez les voyages, envoyez des factures, et plus encore.',
            createAWorkspaceCTA: 'Commencer',
            features: {
                trackAndCollect: 'Suivre et collecter les reçus',
                reimbursements: 'Rembourser les employés',
                companyCards: 'Gérer les cartes d’entreprise',
            },
            notFound: 'Aucun espace de travail trouvé',
            description: 'Les salons sont un excellent endroit pour discuter et travailler avec plusieurs personnes. Pour commencer à collaborer, créez ou rejoignez un espace de travail',
        },
        new: {
            newWorkspace: 'Nouvel espace de travail',
            getTheExpensifyCardAndMore: 'Obtenez la Carte Expensify et plus encore',
            confirmWorkspace: 'Confirmer l’espace de travail',
            myGroupWorkspace: ({workspaceNumber}: {workspaceNumber?: number}) => `Mon espace de travail de groupe${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName: string, workspaceNumber?: number) => `Espace de travail de ${userName}${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
        },
        people: {
            genericFailureMessage: "Une erreur s'est produite lors de la suppression d'un membre de l'espace de travail, veuillez réessayer.",
            approveOnlyRoleBlockedTitle: 'Impossible de modifier ce rôle',
            approveOnlyRoleBlockedConfirm: 'Compris',
            approveOnlyRoleBlockedDescription: 'Les membres en approbation uniquement ne peuvent pas créer de dépenses sur cet espace de travail. Ces points doivent d’abord être résolus :',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: 'Une carte leur est attribuée sur cet espace de travail. Un administrateur de l’espace de travail ou des cartes doit d’abord la désattribuer.',
                isRestrictedByDomainGroup:
                    'Cet espace de travail est l’espace de travail préféré d’un groupe de domaine dont ils font partie. Un administrateur de domaine doit d’abord le modifier.',
                isDefaultPolicy: 'C’est leur espace de travail par défaut. Ils devront en définir un autre avant que vous puissiez mettre à jour leur rôle.',
            },
            removeMembersPrompt: ({memberName}: {memberName: string}) => ({
                one: `Voulez-vous vraiment supprimer ${memberName} ?`,
                other: 'Voulez-vous vraiment supprimer ces membres ?',
            }),
            removeMembersWarningPrompt: (memberName: string, ownerName: string) =>
                `${memberName} est un approbateur dans cet espace de travail. Lorsque vous ne partagerez plus cet espace de travail avec cette personne, nous la remplacerons dans le flux d’approbation par le responsable de l’espace de travail, ${ownerName}`,
            removeMembersTitle: () => ({
                one: 'Supprimer le membre',
                other: 'Supprimer des membres',
            }),
            findMember: 'Trouver un membre',
            removeWorkspaceMemberButtonTitle: 'Supprimer de l’espace de travail',
            removeGroupMemberButtonTitle: 'Retirer du groupe',
            removeRoomMemberButtonTitle: 'Retirer de la discussion',
            removeMemberPrompt: (memberName: string) => `Voulez-vous vraiment supprimer ${memberName} ?`,
            removeMemberTitle: 'Supprimer le membre',
            transferOwner: 'Transférer le responsable',
            makeMember: () => ({
                one: 'Rendre membre',
                other: 'Créer des membres',
            }),
            makeAdmin: () => ({
                one: 'Nommer administrateur de l’espace de travail',
                other: 'Nommer des administrateurs de l’espace de travail',
            }),
            makeGroupAdmin: () => ({
                one: 'Nommer administrateur',
                other: 'Nommer des administrateurs',
            }),
            makeAuditor: () => ({
                one: 'Nommer auditeur',
                other: 'Créer des auditeurs',
            }),
            makeGuest: () => ({
                one: 'Rendre invité',
                other: 'Rendre invités',
            }),
            makePeopleAdmin: () => ({
                one: 'Nommer administrateur des personnes',
                other: 'Nommer des administrateurs des personnes',
            }),
            makePaymentsAdmin: () => ({
                one: 'Nommer administrateur des paiements',
                other: 'Nommer des administrateurs des paiements',
            }),
            selectAll: 'Tout sélectionner',
            error: {
                genericAdd: 'Un problème est survenu lors de l’ajout de ce membre de l’espace de travail',
                cannotRemove: 'Vous ne pouvez pas vous supprimer vous-même ni supprimer le responsable de l’espace de travail',
                genericRemove: 'Un problème est survenu lors de la suppression de ce membre de l’espace de travail',
            },
            makeApproveOnly: () => ({
                one: 'Définir en approbation uniquement',
                other: 'Définir en approbation uniquement',
            }),
            addedWithPrimary: 'Certains membres ont été ajoutés avec leurs identifiants principaux.',
            invitedBySecondaryLogin: (secondaryLogin: string) => `Ajouté par la connexion secondaire ${secondaryLogin}.`,
            workspaceMembersCount: (count: number) => `Nombre total de membres de l'espace de travail : ${count}`,
            importMembers: 'Importer des membres',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) =>
                `Si vous supprimez ${approver} de cet espace de travail, nous le remplacerons dans le workflow d’approbation par ${workspaceOwner}, le responsable de l’espace de travail.`,
            removeMemberPromptPendingApproval: (memberName: string) =>
                `${memberName} a des notes de frais en attente d’approbation. Veuillez lui demander de les approuver ou prendre le contrôle de ses notes de frais avant de le retirer de l’espace de travail.`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) =>
                `Vous ne pouvez pas supprimer ${memberName} de cet espace de travail. Veuillez définir un nouveau responsable des remboursements dans Workflows > Effectuer ou suivre les paiements, puis réessayez.`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `Vous ne pouvez pas supprimer ${memberName} de cet espace de travail tant qu’iel possède une Carte Expensify. Veuillez désactiver sa carte dans Espace de travail > Carte Expensify, puis réessayer.`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Si vous retirez ${memberName} de cet espace de travail, nous le remplacerons en tant qu’exportateur préféré par ${workspaceOwner}, le responsable de l’espace de travail.`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Si vous supprimez ${memberName} de cet espace de travail, nous le remplacerons en tant que contact technique par ${workspaceOwner}, le responsable de l’espace de travail.`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) =>
                `${memberName} a une note de frais en cours de traitement sur laquelle il doit agir. Veuillez lui demander d’effectuer l’action requise avant de le retirer de l’espace de travail.`,
            allMembers: 'Tous les membres',
            admins: 'Administrateurs de l’espace de travail',
            approvers: 'Approbateurs',
            auditors: 'Auditeurs',
            approveOnly: 'Approbation uniquement',
            guests: 'Invités',
            editors: 'Éditeurs',
            emptyRoleFilter: {title: 'Aucun membre ne correspond à ce filtre', subtitle: 'Invitez un membre ou modifiez le filtre ci-dessus.'},
            configureHRSync: (providerName: string) => `Configurer la synchronisation ${providerName}.`,
            syncWithHR: (providerName: string) => `Synchroniser avec ${providerName}`,
            makeCardAdmin: () => ({one: 'Nommer administrateur de carte', other: 'Nommer des administrateurs de carte'}),
            cardAdmins: 'Administrateurs de cartes',
            peopleAdmins: 'Administrateurs des personnes',
            paymentsAdmins: 'Administrateurs des paiements',
            members: 'Membres',
            workArrangement: 'Modalités de travail',
            officeBased: 'Basé au bureau',
            noRegularWorkspace: 'À distance ou mobile',
            workArrangementPage: {
                title: 'Modalités de travail',
                optionOfficeBasedHelp: 'Le membre se rend au bureau. Les trajets domicile-travail ordinaires sont exclus du remboursement.',
                optionNoRegularWorkspaceHelp:
                    'Le membre travaille à domicile ou se déplace entre plusieurs sites sans bureau fixe, donc les règles relatives aux trajets domicile-travail ne s’appliquent pas.',
                futureOnlyNote: 'Les modifications s’appliquent uniquement aux calculs de kilométrage futurs. Les dépenses de kilométrage existantes ne sont pas recalculées.',
            },
            officeLocation: 'Lieu de bureau',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name} (${address})`,
            categoryVisibility: 'Visibilité de la catégorie',
            allCategories: 'Toutes les catégories',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 catégorie',
                other: `${count} catégories`,
            }),
            categoryVisibilityRequiredModal: {title: 'Les membres doivent avoir au moins une catégorie', description: 'Sélectionnez au moins une catégorie que ce membre peut utiliser.'},
            changeOfficeLocation: 'Modifier le lieu de travail',
            changeWorkArrangement: 'Modifier l’organisation du travail',
            editCategoryVisibility: 'Modifier la visibilité des catégories',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `Définir ${categoryCount} pour ${memberCount}. Cela remplace la visibilité de catégorie actuelle.`,
            changeRole: 'Modifier le rôle',
            newRolesBanner: {
                title: 'Nouveaux rôles disponibles',
                subtitle:
                    '<label-text>Donnez aux membres uniquement l’accès dont ils ont besoin grâce aux nouveaux rôles <strong>Approbation uniquement</strong> et <strong>Invité</strong>.</label-text>',
            },
        },
        card: {
            getStartedIssuing: 'Commencez par émettre votre première carte virtuelle ou physique.',
            issueCard: 'Émettre une carte',
            chooseRule: 'Choisir une règle',
            issueNewCard: {
                whoNeedsCard: 'Qui a besoin d’une carte ?',
                inviteNewMember: 'Inviter un nouveau membre',
                findMember: 'Trouver un membre',
                chooseCardType: 'Choisissez un type de carte',
                physicalCard: 'Carte physique',
                physicalCardDescription: 'Idéal pour les gros dépensiers fréquents',
                virtualCard: 'Carte virtuelle',
                virtualCardDescription: 'Instantané et flexible',
                chooseLimitType: 'Choisissez un type de limite',
                smartLimit: 'Limite intelligente',
                smartLimitDescription: 'Dépenser jusqu’à un certain montant avant de nécessiter une approbation',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>Dépenser jusqu’à un certain montant avant de nécessiter une approbation. ${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">Activez les approbations</a>` : 'Activez les approbations'} pour sélectionner cette option.</muted-text-label>`,
                monthly: 'Mensuel',
                monthlyDescription: 'Dépenser jusqu’à un certain montant par mois',
                fixedAmount: 'Montant fixe',
                fixedAmountDescription: 'Dépenser jusqu’à un certain montant une seule fois',
                setLimit: 'Définir une limite',
                cardLimitError: 'Veuillez saisir un montant inférieur à 21 474 836 $',
                giveItName: 'Donnez-lui un nom',
                giveItNameInstruction: 'Rendez-le suffisamment unique pour le distinguer des autres cartes. Des cas d’utilisation spécifiques, c’est encore mieux !',
                cardName: 'Nom de la carte',
                letsDoubleCheck: 'Vérifions une dernière fois que tout est correct.',
                willBeReadyToUse: 'Cette carte sera prête à être utilisée immédiatement.',
                willBeReadyToShip: 'Cette carte sera prête à être expédiée immédiatement.',
                cardholder: 'Titulaire de la carte',
                cardType: 'Type de carte',
                limit: 'Limite',
                limitType: 'Type de limite',
                disabledApprovalForSmartLimitError:
                    'Veuillez activer les approbations dans <strong>Workflows > Ajouter des approbations</strong> avant de configurer des limites intelligentes',
                singleUse: 'À usage unique',
                singleUseDescription: 'Expire après une transaction',
                validFrom: 'Valide à partir du',
                startDate: 'Date de début',
                endDate: 'Date de fin',
                noExpirationHint: 'Une carte sans date d’expiration n’expirera pas',
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `Valide du ${startDate} au ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} au ${endDate}`,
                combineWithExpiration: 'Combiner avec les options d’expiration pour un contrôle des dépenses supplémentaire',
                enterValidDate: 'Entrez une date valide',
                expirationDate: 'Date d’expiration',
                limitAmount: 'Montant de la limite',
                setCardRules: 'Définir les règles de carte',
                addSpendRule: 'Ajouter une règle de dépense',
                addExpirationDate: 'Ajouter une date d’expiration',
                addExpirationDateDescription: 'Si aucune date spécifique n’est définie, la carte expirera en fonction de la date d’expiration déjà indiquée sur la carte',
                amount: 'Montant',
                copyExisting: 'Copier l’existant',
                createNew: 'Créer nouveau',
                spendRulesEmptyStateTitle: 'Aucune règle à sélectionner',
                spendRulesEmptyStateSubtitle: 'Aucune règle pour le moment. Vous pouvez en créer une depuis l’écran précédent.',
            },
            deactivateCardModal: {
                deactivate: 'Désactiver',
                deactivateCard: 'Désactiver la carte',
                deactivateConfirmation: 'La désactivation de cette carte entraînera le refus de toutes les futures transactions et est irréversible.',
            },
            searchRules: 'Rechercher une règle de dépense',
        },
        accounting: {
            settings: 'paramètres',
            title: 'Connexions',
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
                `Une erreur s’est produite avec une connexion configurée dans Expensify Classic. [Accédez à Expensify Classic pour corriger ce problème.](${oldDotPolicyConnectionsURL})`,
            goToODToSettings: 'Accédez à Expensify Classic pour gérer vos paramètres.',
            integrationWaitlist: {
                comingSoon: 'Bientôt disponible',
                joinWaitlist: 'Rejoindre la liste d’attente',
                onWaitlist: 'Vous êtes sur la liste d’attente',
                onWaitlistButton: 'Sur liste d’attente',
                onTheList: 'Vous êtes sur la liste !',
                waitlistDescription: 'Concierge vous enverra un message pour vous informer lorsque cette intégration sera prête et vous expliquer comment la connecter.',
            },
            setup: 'Connecter',
            connectToSandbox: 'Se connecter à Sandbox',
            lastSync: (relativeDate: string) => `Dernière synchronisation ${relativeDate}`,
            notSync: 'Non synchronisé',
            import: 'Importer',
            export: 'Exporter',
            advanced: 'Avancé',
            other: 'Autre',
            syncNow: 'Synchroniser maintenant',
            disconnect: 'Déconnecter',
            reinstall: 'Réinstaller le connecteur',
            disconnectTitle: (connectionName = 'intégration') => `Déconnecter ${connectionName}`,
            syncError: (connectionName) => `Impossible de se connecter à ${connectionName}`,
            accounts: 'Plan comptable',
            taxes: 'Taxes',
            imported: 'Importé',
            notImported: 'Non importé',
            importAsCategory: 'Importé en tant que catégories',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: 'Importé',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: 'Importé en tant que tags',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: 'Importé',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: 'Non importé',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: 'Non importé',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: 'Importé en tant que champs de note de frais',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'Par défaut employé NetSuite',
            },
            disconnectPrompt: (connectionName = 'cette intégration') => `Voulez-vous vraiment déconnecter ${connectionName} ?`,
            enterCredentials: 'Saisissez vos identifiants',
            reconnect: 'Reconnecter',
            updateCredentials: 'Mettre à jour les identifiants',
            claimOffer: {
                xero: {
                    headline: 'Obtenez Xero gratuitement pendant 6 mois !',
                    description:
                        '<muted-text><centered-text>Nouveau sur Xero ? Les clients Expensify bénéficient de 6&nbsp;mois gratuits. Profitez de votre offre ci-dessous.</centered-text></muted-text>',
                    connectButton: 'Se connecter à Xero',
                },
                uber: {
                    headerTitle: 'Uber for Business',
                    headline: 'Bénéficiez de 5 % de réduction sur les trajets Uber',
                    description: `<muted-text><centered-text>Activez Uber for Business via Expensify et économisez 5 % sur tous les trajets professionnels jusqu'en juin. <a href="${CONST.UBER_TERMS_LINK}">Conditions applicables.</a></centered-text></muted-text>`,
                    connectButton: 'Connecter à Uber for Business',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return 'Importation de clients';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return 'Importation d’employés';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return 'Importation de comptes';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return 'Importation de classes';
                        case 'quickbooksOnlineImportLocations':
                            return 'Importation des lieux';
                        case 'quickbooksOnlineImportProcessing':
                            return 'Traitement des données importées';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return 'Synchronisation des notes de frais remboursées et des paiements de factures';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return 'Importation de codes fiscaux';
                        case 'quickbooksOnlineCheckConnection':
                            return `Vérification de la connexion ${integrationName}`;
                        case 'quickbooksOnlineImportMain':
                            return `Importation des données ${integrationName}`;
                        case 'startingImportXero':
                            return 'Importation des données Xero';
                        case 'startingImportQBO':
                            return `Importation des données ${integrationName}`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return 'Importation de données QuickBooks Desktop';
                        case 'quickbooksDesktopImportTitle':
                            return 'Importation du titre';
                        case 'quickbooksDesktopImportApproveCertificate':
                            return 'Importation du certificat d’approbation';
                        case 'quickbooksDesktopImportDimensions':
                            return 'Importation des dimensions';
                        case 'quickbooksDesktopImportSavePolicy':
                            return 'Importation de la politique d’enregistrement';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return 'Synchronisation des données avec QuickBooks toujours en cours... Veuillez vous assurer que le Web Connector est en cours d’exécution';
                        case 'quickbooksOnlineSyncTitle':
                            return `Synchronisation des données ${integrationName}`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return 'Chargement des données';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return 'Mise à jour des catégories';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return 'Mise à jour des clients/projets';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return 'Mise à jour de la liste des personnes';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return 'Mise à jour des champs de note de frais';
                        case 'jobDone':
                            return 'En attente du chargement des données importées';
                        case 'xeroSyncImportChartOfAccounts':
                            return 'Synchronisation du plan comptable';
                        case 'xeroSyncImportCategories':
                            return 'Synchronisation des catégories';
                        case 'xeroSyncImportCustomers':
                            return 'Synchronisation des clients';
                        case 'xeroSyncXeroReimbursedReports':
                            return 'Marquer les notes de frais Expensify comme remboursées';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return 'Marquer les factures et avoirs Xero comme payés';
                        case 'xeroSyncImportTrackingCategories':
                            return 'Synchronisation des catégories de suivi';
                        case 'xeroSyncImportBankAccounts':
                            return 'Synchronisation des comptes bancaires';
                        case 'xeroSyncImportTaxRates':
                            return 'Synchronisation des taux de taxe';
                        case 'xeroCheckConnection':
                            return 'Vérification de la connexion à Xero';
                        case 'xeroSyncTitle':
                            return 'Synchronisation des données Xero';
                        case 'netSuiteSyncConnection':
                            return 'Initialisation de la connexion à NetSuite';
                        case 'netSuiteSyncCustomers':
                            return 'Importation de clients';
                        case 'netSuiteSyncInitData':
                            return 'Récupération des données depuis NetSuite';
                        case 'netSuiteSyncImportTaxes':
                            return 'Importation des taxes';
                        case 'netSuiteSyncImportItems':
                            return 'Importation d’éléments';
                        case 'netSuiteSyncData':
                            return 'Importation de données dans Expensify';
                        case 'netSuiteSyncAccounts':
                            return 'Synchronisation des comptes';
                        case 'netSuiteSyncCurrencies':
                            return 'Synchronisation des devises';
                        case 'netSuiteSyncCategories':
                            return 'Synchronisation des catégories';
                        case 'netSuiteSyncReportFields':
                            return 'Importation de données en tant que champs de note de frais Expensify';
                        case 'netSuiteSyncTags':
                            return 'Importation de données en tant que tags Expensify';
                        case 'netSuiteSyncUpdateConnectionData':
                            return 'Mise à jour des informations de connexion';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return 'Marquer les notes de frais Expensify comme remboursées';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return 'Marquer les factures et notes de frais NetSuite comme payées';
                        case 'netSuiteImportVendorsTitle':
                            return 'Importation de fournisseurs';
                        case 'netSuiteImportCustomListsTitle':
                            return 'Importation de listes personnalisées';
                        case 'netSuiteSyncImportCustomLists':
                            return 'Importation de listes personnalisées';
                        case 'netSuiteSyncImportSubsidiaries':
                            return 'Importation de filiales';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return 'Importation de fournisseurs';
                        case 'intacctCheckConnection':
                            return 'Vérification de la connexion à Sage Intacct';
                        case 'intacctImportDimensions':
                            return 'Importation des dimensions Sage Intacct';
                        case 'intacctImportTitle':
                            return 'Importation des données Sage Intacct';
                        case 'financialForceSyncTitle':
                            return 'Synchronisation des données Certinia';
                        case 'financialForceSyncStep':
                            return 'Synchronisation de la connexion à Certinia';
                        case 'financialForceSyncCategories':
                            return 'Importation de catégories';
                        case 'financialForceSyncTags':
                            return 'Importation de tags';
                        case 'financialForceSyncVendors':
                            return 'Importation de fournisseurs';
                        case 'financialForceSyncContacts':
                            return 'Importation de contacts';
                        case 'financialForceSyncCompanies':
                            return 'Importation d’entreprises';
                        case 'financialForceSyncUsers':
                            return 'Importation des utilisateurs';
                        case 'financialForceSyncDimensions':
                            return 'Importation des dimensions';
                        case 'financialForceMarkAsReimbursed':
                            return 'Marquer les notes de frais comme remboursées';
                        case 'rilletSyncTitle':
                            return 'Synchronisation des données Rillet';
                        case 'rilletSyncConnection':
                            return 'Initialisation de la connexion à Rillet';
                        case 'rilletSyncImportData':
                            return 'Chargement des données';
                        case 'dualEntrySyncTitle':
                            return 'Synchronisation des données DualEntry';
                        case 'dualEntrySyncConnection':
                            return 'Initialisation de la connexion à DualEntry';
                        case 'dualEntrySyncImportData':
                            return 'Chargement des données';
                        case 'dualEntrySyncPayments':
                            return 'Synchronisation des paiements fournisseurs';
                        case 'dualEntrySyncCardSettlements':
                            return 'Synchronisation des règlements de carte';
                        case 'dualEntrySyncTravelSettlements':
                            return 'Synchronisation des règlements de voyage';
                        case 'campfireSyncTitle':
                            return 'Synchronisation des données Campfire';
                        case 'campfireSyncConnection':
                            return 'Initialisation de la connexion à Campfire';
                        case 'zohoBooksSyncTitle':
                            return 'Synchronisation des données Zoho Books';
                        case 'zohoBooksSyncConnection':
                            return 'Initialisation de la connexion à Zoho Books';
                        case 'odooSyncSubsidiaries':
                            return 'Synchronisation des entreprises';
                        case 'odooSyncAccounts':
                            return 'Synchronisation du plan comptable';
                        case 'odooSyncAnalyticPlans':
                            return 'Synchronisation des plans d’analyse';
                        case 'odooSyncTaxRates':
                            return 'Synchronisation des taux de taxe';
                        case 'odooSyncVendors':
                            return 'Synchronisation des fournisseurs';
                        case 'odooSyncConnection':
                            return 'Initialisation de la connexion à Odoo';
                        case 'countSyncTitle':
                            return 'Synchronisation des données COUNT';
                        case 'countSyncConnection':
                            return 'Initialisation de la connexion à COUNT';
                        case 'countSyncImportData':
                            return 'Chargement des données';
                        case 'countSyncPayments':
                            return 'Synchronisation des paiements fournisseurs';
                        case 'campfireSyncImportData':
                            return 'Chargement des données';
                        case 'campfireSyncPayments':
                            return 'Synchronisation des paiements fournisseurs';
                        case 'campfireSyncCardSettlements':
                            return 'Synchronisation des règlements de carte';
                        case 'campfireSyncTravelSettlements':
                            return 'Synchronisation des règlements de voyage';
                        case 'digitsSyncTitle':
                            return 'Synchronisation des données Digits';
                        case 'digitsSyncConnection':
                            return 'Initialisation de la connexion à Digits';
                        case 'digitsSyncImportData':
                            return 'Chargement des données';
                        case 'digitsSyncPayments':
                            return 'Synchronisation des paiements fournisseurs';
                        case 'digitsSyncCardSettlements':
                            return 'Synchronisation des règlements de carte';
                        case 'digitsSyncTravelSettlements':
                            return 'Synchronisation des règlements de voyage';
                        case 'businessCentralSyncTitle':
                            return 'Synchronisation des données Dynamics 365 Business Central';
                        case 'businessCentralSyncConnection':
                            return 'Initialisation de la connexion à Dynamics 365 Business Central';
                        case 'businessCentralSyncImportData':
                            return 'Chargement des données';
                        default: {
                            return `Traduction manquante pour l’étape : ${stage}`;
                        }
                    }
                },
            },
            preferredExporter: 'Exportateur préféré',
            exportPreferredExporterNote: 'L’exportateur préféré peut être n’importe quel administrateur de l’espace de travail.',
            exportPreferredExporterSubNote: 'Une fois défini, l’exportateur préféré verra les notes de frais à exporter dans son compte.',
            exportAs: 'Exporter en',
            exportOutOfPocket: 'Exporter les dépenses remboursables sous forme de',
            exportCompanyCard: 'Exporter les dépenses de carte d’entreprise en tant que',
            exportDate: 'Date d’exportation',
            defaultVendor: 'Fournisseur par défaut',
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName
                    ? `Les dépenses qui ne correspondent pas automatiquement seront par défaut associées à ce fournisseur.`
                    : `Les dépenses qui ne se rapprochent pas automatiquement utiliseront par défaut ce fournisseur. Sinon, elles seront exportées sous ${fallbackVendorName}.`,
            defaultVendorSelectHeader: `Choisissez un fournisseur par défaut pour les dépenses qui ne correspondent pas automatiquement.`,
            defaultAccount: 'Compte par défaut',
            autoSync: 'Synchronisation automatique',
            autoSyncDescription: 'Synchronisez automatiquement NetSuite et Expensify, chaque jour. Exportez les notes de frais finalisées en temps réel',
            reimbursedReports: 'Synchroniser les notes de frais remboursées',
            cardReconciliation: 'Rapprochement de carte',
            reconciliationAccount: 'Compte de rapprochement',
            continuousReconciliation: 'Rapprochement continu',
            saveHoursOnReconciliation:
                'Gagnez des heures lors de chaque période comptable en laissant Expensify rapprocher en continu, pour vous, les relevés et règlements de Carte Expensify.',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink: string, connectionName: string) =>
                `<muted-text-label>Afin d’activer le rapprochement continu, veuillez activer la <a href="${accountingAdvancedSettingsLink}">synchronisation automatique</a> pour ${connectionName}.</muted-text-label>`,
            chooseReconciliationAccount: {
                chooseBankAccount: 'Choisissez le compte bancaire avec lequel les paiements de votre Carte Expensify seront rapprochés.',
                settlementAccountReconciliation: (settlementAccountUrl: string, lastFourPAN: string) =>
                    `Assurez-vous que ce compte correspond à votre <a href="${settlementAccountUrl}">compte de règlement Carte Expensify</a> (se terminant par ${lastFourPAN}) afin que la réconciliation continue fonctionne correctement.`,
                chooseTravelBillingBankAccount: 'Choisissez le compte bancaire sur lequel vos paiements de facturation de voyage consolidée seront rapprochés.',
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) =>
                    `Assurez-vous que ce compte correspond à votre compte de règlement Consolidated Travel Billing (se terminant par ${lastFourPAN}) afin que le rapprochement continu fonctionne correctement.`,
            },
            syncTravelBillingSettlements: 'Synchroniser les règlements de facturation de voyages consolidés',
            syncTravelBillingSettlementsNoAccountTooltip: 'Pour le déverrouiller, définissez un compte pour vos exports.',
            syncTravelBillingSettlementsNoAutoSyncTooltip: 'Pour le déverrouiller, activez la synchronisation automatique.',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            continuousReconciliationFeedSelection:
                '<muted-text-label>Le rapprochement continu est configuré par flux de carte. Sélectionnez un flux pour changer celui que vous configurez.</muted-text-label>',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
            qboConnectionExpiring: ({date}: {date: string}) => `Votre connexion QuickBooks Online expire le ${date}.`,
            qboConnectionExpired: ({date}: {date: string}) => `Votre connexion à QuickBooks Online a expiré le ${date}.`,
            netSuiteOAuthMigrationRequired: 'Mettez à niveau votre connexion NetSuite vers OAuth 2.0 d’ici février 2027.',
            netSuiteOAuthMigrationRequiredUrgent: 'Votre connexion NetSuite nécessite une mise à niveau immédiate vers OAuth 2.0.',
            netSuiteOAuthUpgradeNow: 'Mettre à niveau maintenant',
            connectPage: {
                title: (integrationName: string) => `Se connecter à ${integrationName}`,
                importChartOfAccounts: 'Importer le plan comptable',
                importCodingFields: 'Importer les champs de codage',
                exportApprovedExpenses: 'Exporter les dépenses approuvées',
                exportPaymentsAndSettlements: 'Exporter les paiements et les règlements',
            },
        },
        export: {
            notReadyHeading: 'Pas prêt à être exporté',
            notReadyDescription:
                'Les notes de frais à l’état de brouillon ou en attente ne peuvent pas être exportées vers le système comptable. Veuillez approuver ou payer ces dépenses avant de les exporter.',
        },
        invoices: {
            sendInvoice: 'Envoyer la facture',
            sendFrom: 'Envoyer depuis',
            invoicingDetails: 'Détails de facturation',
            invoicingDetailsDescription: 'Ces informations apparaîtront sur vos factures.',
            companyName: 'Nom de l’entreprise',
            companyWebsite: 'Site web de l’entreprise',
            paymentMethods: {
                personal: 'Personnel',
                business: 'Professionnel',
                chooseInvoiceMethod: 'Choisissez un mode de paiement ci-dessous :',
                payingAsIndividual: 'Payer en tant que particulier',
                payingAsBusiness: 'Payer en tant qu’entreprise',
            },
            invoiceBalance: 'Solde de la facture',
            invoiceBalanceSubtitle:
                'Ceci est votre solde actuel provenant de l’encaissement des paiements de factures. Il sera transféré automatiquement sur votre compte bancaire si vous en avez ajouté un.',
            bankAccountsSubtitle: 'Ajoutez un compte bancaire pour effectuer et recevoir des paiements de factures.',
        },
        invite: {
            member: 'Inviter un membre',
            members: 'Inviter des membres',
            invitePeople: 'Inviter de nouveaux membres',
            genericFailureMessage: 'Une erreur s’est produite lors de l’invitation du membre à l’espace de travail. Veuillez réessayer.',
            pleaseEnterValidLogin: `Veuillez vous assurer que l’adresse e-mail ou le numéro de téléphone est valide (par ex. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
            user: 'utilisateur',
            users: 'utilisateurs',
            invited: 'invité',
            removed: 'supprimé',
            to: 'à',
            from: 'de',
        },
        inviteMessage: {
            confirmDetails: 'Confirmer les détails',
            inviteMessagePrompt: 'Rendez votre invitation encore plus spéciale en ajoutant un message ci-dessous !',
            personalMessagePrompt: 'Message',
            genericFailureMessage: 'Une erreur s’est produite lors de l’invitation du membre à l’espace de travail. Veuillez réessayer.',
            inviteNoMembersError: 'Veuillez sélectionner au moins un membre à inviter',
            joinRequest: ({user, workspaceName}: {user: string; workspaceName: string}) => `${user} a demandé à rejoindre ${workspaceName}`,
        },
        distanceRates: {
            oopsNotSoFast: 'Oups ! Pas si vite...',
            workspaceNeeds: 'Un espace de travail doit avoir au moins un taux de distance activé.',
            requireMapOrGPSDescription: 'La saisie manuelle et par odomètre sera désactivée.',
            requireMapOrGPSLockedByCommuterExclusions:
                'Exclure les trajets domicile-travail nécessite un itinéraire cartographié, la saisie GPS ou cartographique est donc déjà exigée. Cessez d’exclure les trajets domicile-travail pour modifier ce paramètre.',
            commuterExclusions: {
                title: 'Exclure les trajets domicile-travail',
                summaryDisabled: 'Pas d’exclusion du trajet domicile-travail',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `Exclure ${distance} ${unit} par demande`,
                optionDisabledTitle: 'Ne pas exclure les trajets domicile-travail',
                optionDisabledHelp: 'Aucun trajet domicile-travail n’est retiré des demandes.',
                optionFixedDistanceTitle: 'Supprimer la distance fixe',
                optionFixedDistanceHelp: 'Soustrait la même distance de chaque déclaration.',
                distanceLabel: 'Distance',
                summaryHomeAndOffice: 'Utiliser les emplacements domicile et bureau',
                optionHomeAndOfficeTitle: 'Exclure le trajet domicile-travail habituel',
                optionHomeAndOfficeHelp: 'Soustrait le trajet domicile-travail habituel de chaque membre en fonction de son domicile, de son mode de travail et de son bureau.',
                workspaceAddressRequired: {
                    title: 'Pas si vite...',
                    promptStart: 'Vous ne pouvez pas activer le paramètre de calcul par domicile et bureau avant d’ajouter d’abord un lieu de travail dans',
                    linkText: 'Aperçu',
                    promptEnd: '.',
                    cta: 'Compris',
                },
                errors: {
                    distanceMustBePositive: 'La distance doit être un nombre entier positif.',
                    invalidAddress: 'Veuillez saisir une adresse valide',
                    distanceTooLarge: 'La distance est trop grande.',
                },
                workArrangement: {
                    title: 'Organisation de travail par défaut',
                    officeBasedTitle: 'Au bureau',
                    officeBasedHelp: 'Le membre se rend au bureau pour ses trajets domicile-travail. Les trajets habituels sont exclus du remboursement.',
                    noRegularWorkplaceTitle: 'À distance ou mobile',
                    noRegularWorkplaceHelp:
                        "Le membre travaille à domicile ou se déplace entre différents sites sans bureau fixe, donc les règles de trajet domicile-travail ne s'appliquent pas.",
                    startingPrompt: {
                        title: 'Définir une organisation de travail type',
                        prompt: 'Choisissez la disposition qui s’applique à la plupart des membres actuels. Vous pourrez mettre à jour les membres individuellement ou en masse plus tard.',
                        officeBasedHelp: 'La plupart des membres se rendent au bureau. Les trajets domicile-travail habituels sont exclus.',
                        noRegularWorkplaceHelp: 'La plupart des membres travaillent à distance, donc les exclusions domicile-travail ne s’appliquent généralement pas.',
                        confirm: 'Appliquer',
                    },
                },
            },
            distance: 'Distance',
            centrallyManage: 'Gérez les taux de manière centralisée, suivez en miles ou en kilomètres et définissez une catégorie par défaut.',
            emptyRates: {title: 'Aucun taux de distance pour l’instant', subtitle: 'Ajoutez un taux pour rembourser le kilométrage à des taux personnalisés.'},
            rate: 'Taux',
            addRate: 'Ajouter un taux',
            findRate: 'Trouver le taux',
            trackTax: 'Suivre la taxe',
            deleteRates: () => ({
                one: 'Supprimer le taux',
                other: 'Supprimer les taux',
            }),
            enableRates: () => ({
                one: 'Activer le taux',
                other: 'Activer les taux',
            }),
            disableRates: () => ({
                one: 'Désactiver le taux',
                other: 'Désactiver les taux',
            }),
            enableRate: 'Activer le taux',
            status: 'Statut',
            statusActive: 'Actif',
            statusFuture: 'Futur',
            statusExpired: 'Expiré',
            statusInactive: 'Inactif',
            unit: 'Unité',
            ukFuelRateTaxError: 'Veuillez ajouter un taux de taxe de 20 % pour suivre la taxe sur les tarifs de carburant recommandés au Royaume-Uni.',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) =>
                `Veuillez ajouter un taux de taxe de 20 % dans ${integrationName} pour suivre la taxe sur les tarifs de carburant recommandés au Royaume-Uni.`,
            taxFeatureNotEnabledMessage:
                '<muted-text>Les taxes doivent être activées sur l’espace de travail pour utiliser cette fonctionnalité. Rendez-vous dans <a href="#">Plus de fonctionnalités</a> pour effectuer cette modification.</muted-text>',
            deleteDistanceRate: 'Supprimer le taux de distance',
            areYouSureDelete: () => ({
                one: 'Voulez-vous vraiment supprimer ce taux ?',
                other: 'Êtes-vous sûr de vouloir supprimer ces taux ?',
            }),
            errors: {
                rateNameRequired: 'Le nom du taux est obligatoire',
                existingRateName: 'Un taux kilométrique portant ce nom existe déjà',
                nameRequired: 'Le nom est obligatoire.',
                startDateMustBeBeforeEndDate: 'La date de début doit être antérieure à la date de fin',
                amountRequired: 'Le montant est obligatoire.',
            },
            amountPerUnit: (unit: string) => `Montant par ${unit}`,
            startDate: 'Date de début',
            endDate: 'Date de fin',
            autoGeneratedRateTooltip: 'Ce taux est généré automatiquement.',
            taxReclaimableOnAmount: (amount: string) => `Taxe récupérable sur ${amount}`,
            automaticRates: 'Tarifs automatiques',
            autoUpdateGovernmentRate: 'Mettre automatiquement à jour les taux gouvernementaux',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) =>
                `Créer automatiquement de nouveaux taux lorsque ${countryPhrase} publie de nouvelles directives. Ne modifie pas les taux existants.`,
            governmentRateCountries: {
                US: 'les États-Unis',
                CA: 'Canada',
                GB: 'Grande-Bretagne',
                AU: 'Australie',
                AT: "l'Autriche",
                BE: 'la Belgique',
                FI: 'la Finlande',
                DE: "l'Allemagne",
                NL: 'les Pays-Bas',
                PT: 'le Portugal',
                ES: "l'Espagne",
                NO: 'Norvège',
                SE: 'Suède',
                ZA: 'Afrique du Sud',
            },
            governmentRateCountryGeneric: 'votre pays',
            governmentRateSourceCountry: 'Pays source des taux de distance',
            governmentRateCountrySelectionPrompt:
                "Pour continuer à utiliser la fonction de mise à jour automatique des taux de distance gouvernementaux, veuillez confirmer le pays que vous souhaitez utiliser à l'avenir.",
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `Attention ! Si vous changez la devise de l'espace de travail pour ${currency}, les taux kilométriques gouvernementaux que ${countryPhrase} publie seront utilisés à la place. Voulez-vous vraiment continuer ?`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>Basé sur la devise par défaut définie dans <a href="#">Espace de travail &gt; Présentation</a></muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>Défini dans <a href="#">Taux de distance &gt; Paramètres</a></muted-text-label>',
                whichCountry: 'Pour quel pays ce taux s’applique-t-il ?',
                otherCountry: 'Autre pays',
                whatKindOfRate: 'Quel type de taux ?',
                government: 'Gouvernement',
                custom: 'Personnalisé',
                matchesAuthority: (authority: string) => `Correspond à ${authority} et se met automatiquement à jour lorsqu’il change.`,
                alreadyHasGovernmentRate: 'Cet espace de travail a déjà un tarif gouvernemental.',
                governmentRateAuthorities: {
                    US: 'l’IRS',
                    CA: 'l’ARC',
                    GB: 'HMRC',
                    AU: 'l’ATO',
                    NO: "le taux de l'État",
                    SE: 'Skatteverket',
                    ZA: 'SARS',
                    AT: 'le BMF',
                    BE: 'FPS BOSA',
                    FI: 'Vrai',
                    DE: 'le BMF',
                    NL: 'le Belastingdienst',
                    PT: 'le AT',
                    ES: 'l’AEAT',
                },
                noGovernmentRateNotes: {
                    FR: 'Le barème français varie selon la puissance fiscale et la distance annuelle, avec une formule spécifique au‑delà de 5 000 km.',
                    IT: 'Les taux ACI de l’Italie sont recherchés en fonction de la marque, du modèle et du type de carburant.',
                    GR: 'La Grèce n’a pas de taux gouvernemental pour les employeurs privés.',
                    BG: 'La Bulgarie rembourse le carburant selon la norme de consommation du véhicule, et non selon un taux au kilomètre.',
                    SK: 'La Slovaquie paie un montant forfaitaire plus le carburant, ce qui ne correspond pas à un seul taux au kilomètre.',
                    CZ: 'La Tchéquie paie un montant forfaitaire plus le carburant, ce qui ne correspond pas à un seul taux par kilomètre.',
                    HU: 'La Hongrie verse un montant forfaitaire plus le carburant au tarif officiel mensuel, ce qui ne correspond pas à un seul taux par kilomètre.',
                    RO: 'La Roumanie rembourse le carburant selon une norme de consommation, et non à un taux par kilomètre.',
                    SG: 'Singapour n’a pas de taux fixé par le gouvernement. Les employeurs définissent le leur.',
                    HK: 'Hong Kong n’a pas de taux gouvernemental. Les employeurs définissent le leur.',
                },
                noGovernmentRateForOtherCountry: 'Il n’existe pas encore de taux gouvernemental pour ce pays.',
                noGovernmentRateForCountry: (country: string) => `Il n’existe pas encore de taux gouvernemental pour ${country}.`,
                unitPaidIn: (unit: string, currency: string) => `${unit}, payé en ${currency}`,
                governmentRateNotes: {
                    AU: 'Exonéré d’impôt jusqu’à 5 000 km par an. Au-delà, le PAYG est retenu sur l’excédent',
                    AT: 'Exonéré d’impôt jusqu’à 30 000 km par an. Au-delà, l’indemnité est imposable',
                    NL: 'Un seul taux couvre tous les types de transport, y compris le vélo et la marche',
                    NO: 'Exonéré d’impôt jusqu’à 3,50 NOK par km. Le reste est un salaire imposable',
                },
                governmentRateIndexedQuarterly: (date: string) => `Indexé chaque trimestre. C'est le taux à partir du ${date}`,
                governmentRatePerSwedishMil: (amount: string) => `Skatteverket publie, par mille suédois (10 km) : ${amount} par mille pour une voiture`,
            },
        },
        editor: {
            descriptionInputLabel: 'Description',
            nameInputLabel: 'Nom',
            typeInputLabel: 'Type',
            initialValueInputLabel: 'Valeur initiale',
            nameInputHelpText: 'C’est le nom que vous verrez sur votre espace de travail.',
            nameIsRequiredError: 'Vous devez donner un nom à votre espace de travail',
            currencyInputLabel: 'Devise par défaut',
            currencyInputHelpText: 'Toutes les dépenses dans cet espace de travail seront converties dans cette devise.',
            currencyInputDisabledText: (currency: string) => `La devise par défaut ne peut pas être modifiée, car cet espace de travail est lié à un compte bancaire en ${currency}.`,
            save: 'Enregistrer',
            genericFailureMessage: 'Une erreur s’est produite lors de la mise à jour de l’espace de travail. Veuillez réessayer.',
            avatarUploadFailureMessage: 'Une erreur s’est produite lors du téléchargement de l’avatar. Veuillez réessayer.',
            addressContext: 'Une adresse d’espace de travail est requise pour activer Expensify Travel. Veuillez saisir une adresse associée à votre entreprise.',
            policy: 'Politique de dépenses',
            timezoneInputLabel: 'Fuseau horaire',
            timezoneInputHelpText: 'Votre fuseau horaire est utilisé pour la soumission automatique des notes de frais',
            timezoneErrorMessage: 'Le fuseau horaire n’a pas pu être modifié. Veuillez réessayer ou contacter l’assistance.',
            directReimbursementCurrencyTitle: 'Devise non disponible avec le remboursement direct',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `Cet espace de travail rembourse les membres directement via Expensify, ce qui n’est pas disponible en ${currency}. Pour utiliser ${currency}, allez dans Workflows et désactivez puis réactivez Paiements, afin que les paiements soient effectués en dehors d’Expensify.`,
            goToWorkflows: 'Aller aux workflows',
        },
        officeLocations: {
            title: 'Sites de bureau',
            subtitle: 'Ajoutez des bureaux pour les assigner aux membres, par exemple pour le suivi des distances.',
            addOfficeLocation: 'Ajouter un lieu de travail',
            editOfficeLocation: 'Modifier le lieu de travail',
            locationName: 'Nom du lieu',
            locationNameHint: 'Choisissez un surnom de lieu si vous ajoutez plusieurs sites de bureau',
            defaultName: ({officeNumber}: {officeNumber: number}) => `Bureau ${officeNumber}`,
            setAsPrimary: 'Définir comme principal',
            primary: 'Principal',
            deleteOfficeLocation: 'Supprimer le site ?',
            deleteOfficeLocationConfirmation: 'Voulez-vous vraiment supprimer ce bureau ? Les membres seront réassignés au bureau principal.',
            existingOfficeLocationError: 'Un bureau portant ce nom existe déjà',
            setCompanyAddressAsPrimaryConfirmation: 'Définir l’adresse de l’entreprise comme bureau principal ?',
        },
        bankAccount: {
            continueWithSetup: 'Continuer la configuration',
            youAreAlmostDone:
                "Vous avez presque terminé la configuration de votre compte bancaire, ce qui vous permettra d'émettre des cartes corporate, de rembourser des dépenses, de collecter des factures et de payer des factures.",
            streamlinePayments: 'Rationaliser les paiements',
            connectBankAccountNote: 'Remarque : les comptes bancaires personnels ne peuvent pas être utilisés pour les paiements dans les espaces de travail.',
            oneMoreThing: 'Encore une chose !',
            allSet: 'Tout est prêt !',
            accountDescriptionWithCards: 'Ce compte bancaire sera utilisé pour émettre des cartes d’entreprise, rembourser des dépenses, encaisser des factures et payer des notes.',
            letsFinishInChat: 'Terminons dans le chat !',
            finishInChat: 'Terminer dans le chat',
            almostDone: 'Presque terminé !',
            disconnectBankAccount: 'Déconnecter le compte bancaire',
            startOver: 'Recommencer',
            updateDetails: 'Mettre à jour les détails',
            yesDisconnectMyBankAccount: 'Oui, déconnecter mon compte bancaire',
            yesStartOver: 'Oui, recommencer',
            disconnectYourBankAccount: (bankName: string) =>
                `Dissociez votre compte bancaire <strong>${bankName}</strong>. Toutes les transactions en cours pour ce compte seront tout de même exécutées.`,
            clearProgress: 'Recommencer effacera les progrès que vous avez réalisés jusqu’ici.',
            areYouSure: 'Êtes-vous sûr ?',
            workspaceCurrency: 'Devise de l’espace de travail',
            updateCurrencyPrompt:
                'Il semble que votre espace de travail soit actuellement défini sur une devise différente du dollar américain (USD). Veuillez cliquer sur le bouton ci-dessous pour mettre à jour votre devise sur USD maintenant.',
            updateToUSD: 'Mettre à jour en USD',
            updateWorkspaceCurrency: 'Mettre à jour la devise de l’espace de travail',
            workspaceCurrencyNotSupported: "Devise de l'espace de travail non prise en charge",
            notAllowedToAddBankAccount: 'Votre espace de travail est défini sur une devise non prise en charge. Contactez un administrateur de l’espace de travail autorisé à la modifier.',
            yourWorkspace: `Votre espace de travail est défini sur une devise non prise en charge. Consultez la <a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">liste des devises prises en charge</a>.`,
            chooseAnExisting: 'Choisissez un compte bancaire existant pour payer les dépenses ou ajoutez-en un nouveau.',
            changeBankAccount: 'Changer de compte bancaire',
            updateCurrencyForExpensifyCardTitle: 'Obtenir la Carte Expensify',
            euUkUpdateCurrencyForExpensifyCard:
                'La Carte Expensify peut être émise en USD, GBP et EUR. Veuillez mettre à jour cet espace de travail vers une devise prise en charge ou utiliser un autre espace de travail.',
        },
        changeOwner: {
            changeOwnerPageTitle: 'Transférer le responsable',
            addPaymentCardTitle: 'Saisissez votre carte de paiement pour transférer la propriété',
            addPaymentCardButtonText: 'Accepter les conditions et ajouter une carte de paiement',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>Lisez et acceptez les <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">conditions</a> et la <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">politique de confidentialité</a> pour ajouter votre carte.</muted-text-micro>`,
            addPaymentCardPciCompliant: 'Conforme à la norme PCI-DSS',
            addPaymentCardBankLevelEncrypt: 'Chiffrement de niveau bancaire',
            addPaymentCardRedundant: 'Infrastructure redondante',
            addPaymentCardLearnMore: `<muted-text>En savoir plus sur notre <a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">sécurité</a>.</muted-text>`,
            amountOwedTitle: 'Solde impayé',
            amountOwedButtonText: 'OK',
            amountOwedText: 'Ce compte a un solde impayé d’un mois précédent.\n\nVoulez-vous régler ce solde et prendre en charge la facturation de cet espace de travail ?',
            ownerOwesAmountTitle: 'Solde impayé',
            ownerOwesAmountButtonText: 'Transférer le solde',
            ownerOwesAmountText: (email: string, amount: string) => `Le compte propriétaire de cet espace de travail (${email}) a un solde impayé d’un mois précédent.

Souhaitez-vous régler ce montant (${amount}) afin de reprendre la facturation de cet espace de travail ? Votre carte de paiement sera débitée immédiatement.`,
            subscriptionTitle: 'Reprendre l’abonnement annuel',
            subscriptionButtonText: 'Transférer l’abonnement',
            subscriptionText: (usersCount: number, finalCount: number) =>
                `Prendre possession de cet espace de travail fusionnera son abonnement annuel avec votre abonnement actuel. Cela augmentera la taille de votre abonnement de ${usersCount} membres, portant la nouvelle taille de votre abonnement à ${finalCount}. Voulez-vous continuer ?`,
            duplicateSubscriptionTitle: 'Alerte d’abonnement en double',
            duplicateSubscriptionButtonText: 'Continuer',
            duplicateSubscriptionText: (
                email: string,
                workspaceName: string,
            ) => `Il semble que vous essayiez de prendre en charge la facturation des espaces de travail de ${email}, mais pour ce faire, vous devez d’abord être administrateur sur tous ses espaces de travail.

Cliquez sur « Continuer » si vous souhaitez uniquement prendre en charge la facturation pour l’espace de travail ${workspaceName}.

Si vous souhaitez prendre en charge la facturation de l’ensemble de son abonnement, demandez-lui d’abord de vous ajouter comme administrateur à tous ses espaces de travail avant de prendre en charge la facturation.`,
            hasFailedSettlementsTitle: 'Impossible de transférer la responsabilité',
            hasFailedSettlementsButtonText: 'Compris',
            hasFailedSettlementsText: (email: string) =>
                `Vous ne pouvez pas prendre en charge la facturation, car ${email} a un règlement en retard de Carte Expensify. Veuillez lui demander de contacter concierge@expensify.com pour résoudre le problème. Ensuite, vous pourrez prendre en charge la facturation pour cet espace de travail.`,
            failedToClearBalanceTitle: 'Échec de l’annulation du solde',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: 'Nous n’avons pas pu effacer le solde. Veuillez réessayer plus tard.',
            successTitle: 'Youpi ! Tout est prêt.',
            successDescription: 'Vous êtes maintenant le responsable de cet espace de travail.',
            errorTitle: 'Oups ! Pas si vite...',
            errorDescription: `<muted-text><centered-text>Un problème est survenu lors du transfert de la propriété de cet espace de travail. Réessayez ou <concierge-link>contactez Concierge</concierge-link> pour obtenir de l'aide.</centered-text></muted-text>`,
            takeOverAllWorkspacesTitle: 'Reprendre les espaces de travail',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} possède 1 espace de travail où vous êtes administrateur. Voulez-vous le reprendre ?`,
                other: (count: number) => `${ownerName} possède ${count} espaces de travail où vous êtes administrateur. Voulez-vous tous les reprendre, ou seulement celui-ci ?`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: 'Oui, le reprendre',
                other: (count: number) => `Oui, les ${count} espaces`,
            }),
            takeOverThisWorkspaceButtonText: 'Non, seulement celui-ci',
            successAllWorkspacesDescription: () => ({
                one: 'Vous serez le responsable de cet espace de travail dans quelques minutes.',
                other: (count: number) => `Vous serez le responsable des ${count} espaces de travail dans quelques minutes.`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `Reprendre tous ces espaces de travail fusionnera l’abonnement annuel du propriétaire avec le vôtre. Cela augmentera la taille de votre abonnement de 1 membre, ce qui portera votre nouvelle taille d’abonnement à ${finalCount}.`,
                other: (count: number) =>
                    `Reprendre tous ces espaces de travail fusionnera l’abonnement annuel du propriétaire avec le vôtre. Cela augmentera la taille de votre abonnement de ${count} membres, ce qui portera votre nouvelle taille d’abonnement à ${finalCount}.`,
            }),
        },
        exportAgainModal: {
            title: 'Attention !',
            description: ({
                reportName,
                connectionName,
                connectionNameFriendly,
            }) => `Les notes de frais suivantes ont déjà été exportées vers ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}. Voulez-vous vraiment les exporter à nouveau ?

${reportName}`,
            confirmText: 'Oui, exporter à nouveau',
            cancelText: 'Annuler',
        },
        exportDifferentCompaniesModal: {
            title: 'Attention !',
            description: (connectionName: ConnectionName, connectionNameFriendly?: string) =>
                `Les notes de frais sélectionnées sont liées à différentes sociétés ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}, elles ne peuvent donc pas être exportées ensemble. Sélectionnez des notes de frais liées à la même société et réessayez.`,
            confirmText: 'Compris',
        },
        exportPartialModal: {
            title: (exportableCount: number, selectedCount: number, integration: ConnectionName, connectionNameFriendly?: string) =>
                `Exporter ${exportableCount}/${selectedCount} notes de frais vers ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} ?`,
            description: (integration: ConnectionName, hasReportsOnOtherIntegrations: boolean, hasIneligibleReports: boolean, connectionNameFriendly?: string) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`Seules les notes de frais liées à ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} seront exportées.`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`Seules les notes de frais pouvant être exportées seront exportées.`);
                }
                return `${reasons.join('\n\n')}\n\nLes notes de frais suivantes seront exportées :`;
            },
            confirmText: () => ({
                one: `Exporter 1 rapport`,
                other: (count: number) => `Exporter ${count} rapports`,
            }),
            cancelText: 'Annuler',
        },
        upgrade: {
            reportFields: {
                title: 'Champs de note de frais',
                description: `Les champs de note de frais vous permettent de spécifier des détails au niveau de l’en‑tête, distincts des tags qui concernent les dépenses ligne par ligne. Ces détails peuvent inclure des noms de projet spécifiques, des informations sur les déplacements professionnels, des emplacements, et plus encore.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les champs de note de frais sont uniquement disponibles avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            invoiceFields: {
                title: 'Champs de facture',
                description: `Les champs de facture vous permettent d'inclure des détails supplémentaires au niveau de la facture.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les champs de facture sont uniquement disponibles avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `Profitez de la synchronisation automatisée et réduisez les saisies manuelles grâce à l’intégration Expensify + NetSuite. Obtenez des informations financières détaillées et en temps réel avec la prise en charge des segments natifs et personnalisés, y compris la correspondance des projets et des clients.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration NetSuite est disponible uniquement avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `Profitez de la synchronisation automatisée et réduisez les saisies manuelles grâce à l’intégration Expensify + Sage Intacct. Obtenez des informations financières détaillées et en temps réel avec des dimensions définies par l’utilisateur, ainsi qu’un codage des dépenses par service, classe, site, client et projet (mission).`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration à Sage Intacct est disponible uniquement avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `Profitez de la synchronisation automatique et réduisez les saisies manuelles grâce à l’intégration Expensify + QuickBooks Desktop. Gagnez en efficacité maximale avec une connexion bidirectionnelle en temps réel et un codage des dépenses par classe, article, client et projet.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration QuickBooks Desktop est uniquement disponible avec l’abonnement Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `Connectez Intuit Enterprise Suite à Expensify pour synchroniser automatiquement vos données comptables et réduire les saisies manuelles.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Notre intégration Intuit Enterprise Suite est uniquement disponible avec le forfait Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `Profitez de la synchronisation automatisée et réduisez les saisies manuelles grâce à l’intégration Expensify + Certinia. Alignez les dimensions de codage des dépenses et la synchronisation fiscale sur votre configuration Certinia pour une meilleure visibilité financière.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration Certinia est disponible uniquement avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `Profitez de la synchronisation automatisée et réduisez les saisies manuelles grâce à l’intégration Expensify + Rillet. Alignez les dimensions de codage des dépenses et la synchronisation fiscale sur votre configuration Rillet pour une meilleure visibilité financière.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration Rillet est disponible uniquement avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `Profitez de la synchronisation automatisée et réduisez les saisies manuelles grâce à l’intégration Expensify + DualEntry. Alignez les dimensions de codage des dépenses et la synchronisation fiscale sur votre configuration DualEntry pour une meilleure visibilité financière.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration DualEntry est disponible uniquement avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `Profitez de la synchronisation automatisée et réduisez les saisies manuelles grâce à l’intégration Expensify + Campfire. Alignez les dimensions de codage des dépenses et la synchronisation fiscale sur votre configuration Campfire pour une meilleure visibilité financière.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration Campfire est disponible uniquement avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `Profitez de la synchronisation automatisée et réduisez les saisies manuelles grâce à l’intégration Expensify + Digits. Alignez les dimensions de codage des dépenses sur votre configuration Digits pour une meilleure visibilité financière.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration Digits est disponible uniquement avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `Profitez de la synchronisation automatisée et réduisez les saisies manuelles grâce à l’intégration Expensify + Dynamics 365 Business Central. Alignez les dimensions de codage des dépenses et la synchronisation fiscale sur votre configuration Dynamics 365 Business Central pour une meilleure visibilité financière.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Notre intégration Dynamics 365 Business Central est disponible uniquement avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: 'Approbations avancées',
                description: `Si vous souhaitez ajouter plusieurs niveaux d’approbation au processus – ou simplement vous assurer que les plus grosses dépenses sont examinées une fois de plus – nous avons ce qu’il vous faut. Les approbations avancées vous aident à mettre en place les bons contrôles à chaque niveau afin de garder les dépenses de votre équipe sous contrôle.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les approbations avancées sont uniquement disponibles avec l’offre Control, qui commence à <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            categories: {
                title: 'Catégories',
                description: 'Les catégories vous permettent de suivre et d’organiser les dépenses. Utilisez nos catégories par défaut ou ajoutez les vôtres.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les catégories sont disponibles avec l’offre Collect, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            glCodes: {
                title: 'Codes de grand livre',
                description: `Ajoutez des codes de grand livre à vos catégories et tags pour exporter facilement les dépenses vers vos systèmes de comptabilité et de paie.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les codes de grand livre ne sont disponibles qu’avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: 'Codes de grand livre et de paie',
                description: `Ajoutez des codes de grand livre et de paie à vos catégories pour faciliter l’exportation des dépenses vers vos systèmes de comptabilité et de paie.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les codes de grand livre et de paie sont uniquement disponibles avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            taxCodes: {
                title: 'Codes de taxe',
                description: `Ajoutez des codes de taxe à vos taxes pour faciliter l’exportation des dépenses vers vos systèmes comptables et de paie.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les codes fiscaux sont uniquement disponibles avec l'abonnement Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            companyCards: {
                title: 'Cartes d’entreprise illimitées',
                description: `Vous devez ajouter davantage de flux de cartes ? Débloquez un nombre illimité de cartes d’entreprise pour synchroniser les transactions de tous les principaux émetteurs de cartes.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Ceci est uniquement disponible avec l’abonnement Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            rules: {
                title: 'Règles',
                description: `Les règles s’exécutent en arrière-plan et gardent vos dépenses sous contrôle pour que vous n’ayez pas à vous soucier des petits détails.

Rendez obligatoires des informations de dépense comme les reçus et les descriptions, définissez des limites et des valeurs par défaut, et automatisez les approbations et les paiements – le tout en un seul endroit.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les règles sont uniquement disponibles avec le forfait Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>L’accès illimité aux règles est uniquement disponible avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            perDiem: {
                title: 'Indemnité journalière',
                description:
                    'Les indemnités journalières sont un excellent moyen de garder vos frais quotidiens conformes et prévisibles lorsque vos employés voyagent. Profitez de fonctionnalités comme des taux personnalisés, des catégories par défaut et des détails plus précis comme les destinations et les sous-taux.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les indemnités journalières ne sont disponibles que dans l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            travel: {
                title: 'Déplacements',
                description:
                    'Expensify Travel est une nouvelle plateforme de réservation et de gestion de voyages d’affaires qui permet aux membres de réserver des hébergements, des vols, des moyens de transport et plus encore.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Voyage est disponible avec l’offre Collect, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            reports: {
                title: 'Notes de frais',
                description: 'Les notes de frais vous permettent de regrouper les dépenses pour en faciliter le suivi et l’organisation.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les notes de frais sont disponibles avec l’offre Collect, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            multiLevelTags: {
                title: 'Tags multi-niveaux',
                description:
                    'Les tags multi-niveaux vous aident à suivre les dépenses avec plus de précision. Assignez plusieurs tags à chaque poste – comme le service, le client ou le centre de coûts – pour saisir tout le contexte de chaque dépense. Cela permet d’obtenir des rapports plus détaillés, des workflows d’approbation et des exports comptables plus précis.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les tags multi-niveaux sont uniquement disponibles avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            distanceRates: {
                title: 'Taux de distance',
                description: 'Créez et gérez vos propres taux, suivez en miles ou en kilomètres, et définissez des catégories par défaut pour les dépenses de distance.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les taux de distance sont disponibles avec l’abonnement Collect, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: 'Niveaux d’approbation multiples',
                description:
                    'Les niveaux d’approbation multiples sont un outil de workflow destiné aux entreprises qui exigent que plusieurs personnes approuvent une note de frais avant qu’elle puisse être remboursée.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les niveaux d’approbation multiples sont uniquement disponibles avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            pricing: {
                perActiveMember: 'par membre actif et par mois.',
                perMember: 'par membre et par mois.',
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">En savoir plus</a> sur nos offres et nos tarifs.</muted-text>`,
            upgradeToUnlock: 'Débloquer cette fonctionnalité',
            completed: {
                headline: `Vous avez mis à niveau votre espace de travail !`,
                successMessage: (policyName: string, planName: string, subscriptionLink: string) =>
                    `<centered-text>Vous avez réussi à passer ${policyName} au plan ${planName} ! <a href="${subscriptionLink}">Afficher votre abonnement</a> pour plus de détails.</centered-text>`,
                categorizeMessage: `Vous êtes passé avec succès au forfait Collect. Vous pouvez maintenant catégoriser vos dépenses !`,
                travelMessage: `Vous êtes passé avec succès au plan Collect. Vous pouvez maintenant commencer à réserver et gérer vos voyages !`,
                distanceRateMessage: `Vous êtes passé avec succès au forfait Collect. Vous pouvez maintenant modifier le taux de distance !`,
                gotIt: 'Compris, merci',
                createdWorkspace: `Vous avez créé un espace de travail !`,
            },
            commonFeatures: {
                title: 'Passer au forfait Contrôle',
                collect: {
                    title: 'Passer au forfait Collect',
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Le plan Collect commence à <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`} <a href="${learnMoreMethodsRoute}">En savoir plus</a> sur nos plans et nos tarifs.</muted-text>`,
                    note: 'Débloquez les fonctionnalités essentielles pour votre entreprise, notamment :',
                },
                note: 'Débloquez nos fonctionnalités les plus puissantes, notamment :',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Le plan Control commence à <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`} <a href="${learnMoreMethodsRoute}">En savoir plus</a> sur nos plans et nos tarifs.</muted-text>`,
                    benefit1: 'Connexions comptables avancées (NetSuite, Sage Intacct et plus)',
                    benefit2: 'Règles de dépenses intelligentes',
                    benefit3: 'Flux d’approbation multi-niveaux',
                    benefit4: 'Contrôles de sécurité renforcés',
                    toUpgrade: 'Pour passer à la version supérieure, cliquez',
                    selectWorkspace: 'sélectionnez un espace de travail et modifiez le type de forfait en',
                },
                upgradeWorkspaceWarning: `Impossible de mettre à niveau l’espace de travail`,
                createWorkspaceWarning: `Impossible de créer l’espace de travail`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt:
                    'Votre entreprise a restreint la création d’espaces de travail. Veuillez contacter un administrateur pour obtenir de l’aide.',
            },
            hr: {
                title: 'Intégrations RH',
                description:
                    'Connectez votre fournisseur RH pour synchroniser automatiquement les employés et gérer les workflows d’approbation. Maintenez la liste de votre équipe et la structure de reporting à jour sans travail manuel.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les intégrations RH sont uniquement disponibles avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            approvalSubmit: {
                title: 'Approbations',
                description: 'Configurez de manière centralisée à qui tous les membres soumettent en activant les approbations.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les validations sont disponibles avec les forfaits Collect et Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: 'Approuver les notes de frais',
                description:
                    'Examinez, approuvez et gardez vos dépenses sous contrôle en un seul endroit. Les workflows d’approbation vous aident à maîtriser les coûts, à appliquer les politiques de votre entreprise et à rembourser vos employés plus rapidement.',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>Les workflows d’approbation sont uniquement disponibles avec l’offre Collect, à partir de <strong>${formattedPrice}</strong> par membre actif et par mois.</muted-text>`,
            },
            companyCardSubmit: {
                title: 'Cartes d’entreprise',
                description: `Apportez votre propre carte professionnelle dans Expensify pour bénéficier de l’importation automatique, de la catégorisation automatique, de règles personnalisables et du rapprochement intégré.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>L’importation de cartes d’entreprise est disponible avec les offres Collect et Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Expensify Travel',
                description:
                    'Réservez des vols, hôtels, voitures et trains à tarif réduit partout dans le monde depuis Expensify, avec rapports de devoir de diligence et gestion intégrée des dépenses.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Expensify Travel est disponible avec les forfaits Collect et Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            roles: {
                title: 'Rôles',
                description: 'Attribuez différents rôles aux différents membres pour augmenter ou réduire la visibilité et le contrôle selon les besoins.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les rôles sont disponibles avec les formules Collect et Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            payments: {
                title: 'Paiements',
                description: 'Remboursez vos employé·e·s directement depuis le compte bancaire de votre entreprise.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les paiements sont disponibles avec les offres Collect et Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            accounting: {
                title: 'Comptabilité',
                description:
                    'Synchronisez les catégories, les tags, les taux de taxe et plus encore depuis votre système comptable vers Expensify, et exportez également les notes de frais et les transactions par carte – sans saisie (ni fautes de frappe) !',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La comptabilité est disponible avec les offres Collect et Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Carte Expensify',
                description:
                    'Émettez des cartes d’entreprise (y compris des cartes virtuelles) directement depuis votre propre compte bancaire pour bénéficier d’un contrôle des dépenses en temps réel avec une connexion infaillible, et jusqu’à 2 % de cashback !',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La carte Expensify est disponible avec les offres Collect et Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
                upgradeButton: 'Mettre à niveau et activer',
            },
            invoicing: {
                title: 'Facturation',
                description:
                    'Créez, envoyez et suivez des factures professionnelles, le tout dans Expensify. Soyez payé plus rapidement grâce aux paiements intégrés et à la visibilité en temps réel.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La facturation est disponible avec les offres Collect et Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            controlPolicyRoles: {
                title: 'Contrôler les rôles de politique',
                description: 'Accordez aux membres un accès spécifique en attribuant des rôles comme Auditeur ou Administrateur de carte.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les rôles spécialisés dans l’espace de travail sont uniquement disponibles avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            unlockFeatures: 'Débloquez ces fonctionnalités !',
            publicReceiptVisibility: {
                title: 'Visibilité publique du reçu',
                description:
                    'Si vous souhaitez rendre les liens de vos reçus accessibles à toute personne, comme un client ou un comptable externe, cette fonctionnalité est faite pour vous.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La visibilité publique des reçus est uniquement disponible avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: 'Mettre automatiquement à jour les taux gouvernementaux',
                description:
                    'Si vous souhaitez qu’Expensify maintienne vos taux kilométriques à jour dès que votre gouvernement publie de nouvelles directives, cette fonctionnalité est faite pour vous.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La mise à jour automatique des taux gouvernementaux est uniquement disponible avec l'offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: 'Plusieurs niveaux d’approbation',
                description:
                    'Les niveaux d’approbation multiples sont un outil de workflow pour les entreprises qui exigent que plus d’une personne approuve une note de frais avant qu’elle puisse être remboursée.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Les niveaux d’approbation multiples sont uniquement disponibles avec l’offre Control, à partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `par membre et par mois.` : `par membre actif et par mois.`}</muted-text>`,
            },
        },
        downgrade: {
            commonFeatures: {
                title: 'Rétrograder vers Collect',
                note: "Vous perdrez l'accès aux fonctionnalités suivantes",
                benefits: {
                    confirm: 'Vous devrez modifier le « Type de plan » de chaque espace de travail en « Collect » afin de bénéficier du tarif Collect.',
                    benefit1: 'NetSuite, Sage Intacct, QuickBooks Desktop, Oracle, Microsoft Dynamics, Certinia',
                    benefit2: 'Gusto, TriNet, Workday',
                    benefit3: 'SSO/SAML',
                    benefit4: 'Règles de dépenses intelligentes, indemnités journalières, approbations multi-niveaux, rapports personnalisés et budgétisation',
                    headsUp: 'Attention !',
                    multiWorkspaceNote: 'Vous devrez rétrograder tous vos espaces de travail avant votre premier paiement mensuel pour commencer un abonnement au tarif Collect. Cliquez',
                    selectStep: '> sélectionnez chaque espace de travail > modifiez le type d’abonnement en',
                    benefit1Label: 'Intégrations ERP',
                    benefit2Label: 'Intégrations RH',
                    benefit3Label: 'Sécurité',
                    benefit4Label: 'Avancé',
                    important: 'IMPORTANT :',
                },
                noteAndMore: 'et plus :',
            },
            completed: {
                headline: 'Votre espace de travail a été rétrogradé',
                description: 'Vous avez d’autres espaces de travail sur le forfait Control. Pour être facturé au tarif Collect, vous devez rétrograder tous les espaces de travail.',
                gotIt: 'Compris, merci',
            },
        },
        payAndDowngrade: {
            title: 'Payer et rétrograder',
            headline: 'Votre dernier paiement',
            description1: (formattedAmount: string) => `Votre facture finale pour cet abonnement sera de <strong>${formattedAmount}</strong>`,
            description2: (date: string) => `Voici la répartition pour le ${date} :`,
            subscription:
                'Attention ! Cette action mettra fin à votre abonnement Expensify, supprimera cet espace de travail et retirera tous les membres de l’espace de travail. Si vous souhaitez conserver cet espace de travail et seulement vous retirer, demandez d’abord à un autre administrateur de reprendre la facturation.',
            genericFailureMessage: 'Une erreur s’est produite lors du paiement de votre facture. Veuillez réessayer.',
        },
        restrictedAction: {
            restricted: 'Restreint',
            actionsAreCurrentlyRestricted: (workspaceName: string) => `Les actions sur l’espace de travail ${workspaceName} sont actuellement restreintes`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName: string) =>
                `Le responsable de l’espace de travail, ${workspaceOwnerName}, doit ajouter ou mettre à jour la carte de paiement enregistrée pour débloquer la nouvelle activité de l’espace de travail.`,
            youWillNeedToAddOrUpdatePaymentCard: 'Vous devez ajouter ou mettre à jour la carte de paiement enregistrée afin de débloquer la nouvelle activité de l’espace de travail.',
            addPaymentCardToUnlock: 'Ajoutez une carte de paiement pour tout débloquer !',
            addPaymentCardToContinueUsingWorkspace: 'Ajoutez une carte de paiement pour continuer à utiliser cet espace de travail',
            pleaseReachOutToYourWorkspaceAdmin: 'Veuillez contacter l’administrateur de votre espace de travail pour toute question.',
            chatWithYourAdmin: 'Discuter avec votre administrateur',
            chatInAdmins: 'Discuter dans #admins',
            addPaymentCard: 'Ajouter une carte de paiement',
            goToSubscription: 'Accéder à l’abonnement',
        },
        rules: {
            individualExpenseRules: {
                title: 'Dépenses',
                subtitle: (categoriesPageLink: string, tagsPageLink: string) =>
                    `<muted-text>Définissez des contrôles de dépenses et des paramètres par défaut pour chaque dépense. Vous pouvez également créer des règles pour les <a href="${categoriesPageLink}">catégories</a> et les <a href="${tagsPageLink}">tags</a>.</muted-text>`,
                receiptRequiredAmount: 'Montant nécessitant un reçu',
                receiptRequiredAmountDescription: 'Exiger des reçus lorsque la dépense dépasse ce montant, sauf si une règle de catégorie le remplace.',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `Le montant ne peut pas être supérieur au montant requis du reçu détaillé (${amount})`,
                itemizedReceiptRequiredAmount: 'Montant nécessitant un reçu détaillé',
                itemizedReceiptRequiredAmountDescription: 'Exiger des reçus détaillés lorsque la dépense dépasse ce montant, sauf si une règle de catégorie le remplace.',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `Le montant ne peut pas être inférieur au montant requis pour les reçus réguliers (${amount})`,
                maxExpenseAmount: 'Montant maximal de la dépense',
                maxExpenseAmountDescription: 'Signaler les dépenses qui dépassent ce montant, sauf si une règle de catégorie prévaut.',
                maxAge: 'Âge maximal',
                maxExpenseAge: 'Ancienneté maximale de la dépense',
                maxExpenseAgeDescription: 'Signaler les dépenses plus anciennes qu’un certain nombre de jours.',
                maxExpenseAgeDays: () => ({
                    one: '1 jour',
                    other: (count: number) => `${count} jours`,
                }),
                cashExpenseDefault: 'Paramètres par défaut pour les dépenses en espèces',
                cashExpenseDefaultDescription:
                    'Choisissez comment les dépenses payées en espèces doivent être créées. Une dépense est considérée comme une dépense en espèces si ce n’est pas une transaction de carte de société importée. Cela inclut les dépenses créées manuellement, les reçus, les indemnités journalières, les dépenses de distance et de temps.',
                reimbursableDefault: 'Remboursable',
                reimbursableDefaultDescription: 'Les dépenses sont le plus souvent remboursées aux employés',
                nonReimbursableDefault: 'Non remboursable',
                nonReimbursableDefaultDescription: 'Les dépenses sont occasionnellement remboursées aux employés',
                alwaysReimbursable: 'Toujours remboursable',
                alwaysReimbursableDescription: 'Les dépenses sont toujours remboursées aux employés',
                alwaysNonReimbursable: 'Toujours non remboursable',
                alwaysNonReimbursableDescription: 'Les dépenses ne sont jamais remboursées aux employés',
                billableDefaultDescription: 'Choisissez si les dépenses en espèces et par carte de crédit doivent être facturables par défaut.',
                billable: 'Facturable',
                billableDescription: 'Les dépenses sont le plus souvent refacturées aux clients',
                nonBillable: 'Non refacturable',
                nonBillableDescription: 'Les dépenses sont parfois refacturées aux clients',
                eReceipts: 'e-reçus',
                eReceiptsHint: `Les e-reçus sont créés automatiquement [pour la plupart des transactions par carte en USD](${CONST.DEEP_DIVE_ERECEIPTS}).`,
                attendeeTracking: 'Suivi des participants',
                attendeeTrackingHint: 'Suivez le coût par personne pour chaque dépense.',
                prohibitedDefaultDescription: 'Signaler les reçus contenant ces postes pour examen manuel.',
                prohibitedExpenses: 'Dépenses interdites',
                alcohol: 'Alcool',
                hotelIncidentals: 'Frais annexes d’hôtel',
                gambling: 'Jeux d’argent',
                tobacco: 'Tabac',
                adultEntertainment: 'Divertissement pour adultes',
                giftCard: 'Achats de cartes-cadeaux',
                handwrittenReceipt: 'Reçus manuscrits',
                requireCompanyCard: "Exiger l'utilisation de cartes d'entreprise pour tous les achats",
                requireCompanyCardDescription: 'Signaler toutes les dépenses en espèces, y compris le kilométrage et les indemnités journalières.',
                requireCompanyCardDisabledTooltip: 'Activez les cartes d’entreprise (dans Plus de fonctionnalités) pour déverrouiller.',
                publicReceiptVisibility: 'Visibilité publique du reçu',
                publicReceiptVisibilityHintEnabled: 'Les reçus sont visibles par toute personne disposant de l’URL. L’accès à la note de frais contenant le reçu n’est pas requis.',
                publicReceiptVisibilityHintDisabled: 'Les reçus ne sont visibles que par les membres Expensify ayant accès à la note de frais contenant le reçu.',
                enableTagsToUnlockTitle: 'Activer les tags ?',
                enableTagsToUnlockPrompt: 'Activez les tags (sous Plus de fonctionnalités) pour débloquer.',
                enableCategoriesToUnlockTitle: 'Activer les catégories ?',
                enableCategoriesToUnlockPrompt: 'Activez les catégories (dans Plus de fonctionnalités) pour déverrouiller.',
                enableCategoriesAndRequirePrompt: 'Voulez-vous vraiment activer les catégories et les rendre obligatoires pour toutes les dépenses ?',
                enableTagsPrompt: 'Voulez-vous vraiment activer les tags ? Vous pourrez les rendre obligatoires pour toutes les dépenses une fois que vous aurez au moins un tag.',
                noTagsToRequirePrompt: "Vous n'avez aucun tag. Veuillez créer un tag.",
                noCategoriesToRequirePrompt: 'Vous n’avez aucune catégorie. Veuillez créer une catégorie.',
            },
            expenseReportRules: {
                title: 'Avancé',
                subtitle: 'Automatisez la conformité des notes de frais, les approbations et le paiement.',
                preventSelfApprovalsTitle: 'Empêcher les auto-approbations',
                preventSelfApprovalsSubtitle: 'Empêcher les membres de l’espace de travail d’approuver leurs propres notes de frais.',
                autoApproveCompliantReportsTitle: 'Approuver automatiquement les notes de frais conformes',
                autoApproveCompliantReportsSubtitle: 'Configurer quelles notes de frais sont éligibles à l’auto-approbation.',
                autoApproveReportsUnderTitle: 'Approuver automatiquement les notes de frais dont toutes les dépenses sont inférieures à',
                autoApproveReportsUnderDescription: 'Les notes de frais entièrement conformes dont toutes les dépenses sont en dessous de ce montant seront automatiquement approuvées.',
                randomReportAuditTitle: 'Audit aléatoire de notes de frais',
                randomReportAuditDescription: 'Exiger que certaines notes de frais soient approuvées manuellement, même si elles sont éligibles à l’auto-approbation.',
                autoPayApprovedReportsTitle: 'Payer automatiquement les notes de frais approuvées',
                autoPayApprovedReportsSubtitle: 'Configurez quelles notes de frais sont éligibles au paiement automatique.',
                autoPayApprovedReportsLimitError: (currency?: string) => `Veuillez saisir un montant inférieur à ${currency ?? ''}20 000`,
                autoPayApprovedReportsLockedSubtitle: 'Accédez à Plus de fonctionnalités et activez les flux de travail, puis ajoutez les paiements pour déverrouiller cette fonctionnalité.',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink: string) =>
                    `Le paiement automatique n’est disponible qu’avec l’offre Control. [Mettez à niveau](${upgradeLink}) pour déverrouiller cette fonctionnalité.`,
                autoPayReportsUnderTitle: 'Notes de frais payées automatiquement sous',
                autoPayReportsUnderDescription: 'Les notes de frais entièrement conformes en dessous de ce montant seront payées automatiquement.',
                autoPayCrossBorderFeesDisclosure:
                    'Les paiements internationaux utilisent le taux de change moyen du marché au moment du paiement. Des frais variables de 1 % s’appliquent à tous les paiements internationaux, sauf pour les devises suivantes : CRC (1,32 %), KES (1,01 %), MAD (1,60 %), NPR (1,05 %), UGX (1,47 %), UYU (1,12 %).\n\nLes taux et frais exacts ne peuvent pas être consultés avant le paiement lorsqu’une note de frais est payée automatiquement. Une ventilation détaillée complète (y compris le taux de change exact, les frais et le montant final) est disponible sur la note de frais immédiatement après le paiement.',
                unlockFeatureEnableWorkflowsSubtitle: (featureName: string) => `Ajoutez ${featureName} pour déverrouiller cette fonctionnalité.`,
                enableFeatureSubtitle: (featureName: string, moreFeaturesLink?: string) =>
                    `Allez dans [plus de fonctionnalités](${moreFeaturesLink}) et activez ${featureName} pour déverrouiller cette fonctionnalité.`,
                preventPayoutNonReimbursableReportsTitle: 'Empêcher de marquer les notes de frais non remboursables comme payées',
                preventPayoutNonReimbursableReportsSubtitle: 'Ne pas autoriser les administrateurs à marquer les notes de frais non remboursables comme payées.',
            },
            agentsPromoBanner: {
                title: 'Vous ne voyez pas la règle dont vous avez besoin ? Ajoutez un agent',
                subtitle: 'Ajoutez des règles complexes et réduisez les approbations manuelles grâce à des agents personnalisés.',
                cta: 'Essayer',
            },
            merchantRules: {
                title: 'Commerçant',
                subtitle: 'Définissez les règles de commerçant pour que les dépenses arrivent correctement codées et nécessitent moins de nettoyage.',
                addRule: 'Ajouter une règle de marchand',
                addRuleTitle: 'Ajouter une règle',
                editRuleTitle: 'Modifier la règle',
                importRulesTitle: 'Importer des règles de marchand',
                importRulesSupportingText:
                    'Faites correspondre chaque colonne de votre feuille de calcul à un champ de règle de marchand. Si tout semble correct, cliquez ci-dessous pour importer vos règles.',
                importColumnMerchantIs: 'Le marchand est',
                importColumnMerchantContains: 'Le marchand contient',
                importColumnUpdatedMerchant: 'Marchand mis à jour',
                importColumnUpdatedCategory: 'Catégorie mise à jour',
                importColumnUpdatedTag: 'Tag mis à jour',
                importColumnUpdatedDescription: 'Description mise à jour',
                importColumnUpdatedVendor: 'Fournisseur mis à jour',
                expensesWith: 'Pour les dépenses avec :',
                expensesExactlyMatching: 'Pour les dépenses correspondant exactement :',
                applyUpdates: 'Appliquer ces mises à jour :',
                saveRule: 'Enregistrer la règle',
                previewMatches: 'Aperçu des correspondances',
                previewMatchesDescription: 'Voyez comment cette règle s’applique à vos dépenses',
                preview: 'Aperçu',
                confirmError: 'Saisissez un commerçant et appliquez au moins une mise à jour',
                confirmErrorMerchant: 'Veuillez saisir le commerçant',
                confirmErrorUpdate: 'Veuillez appliquer au moins une mise à jour',
                previewMatchesEmptyStateTitle: 'Rien à afficher',
                previewMatchesEmptyStateSubtitle: 'Aucune dépense non soumise ne correspond à cette règle.',
                deleteRule: 'Supprimer la règle',
                deleteRuleConfirmation: 'Voulez-vous vraiment supprimer cette règle ?',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `Si le commerçant ${isExactMatch ? 'correspond exactement' : 'contient'} « ${merchantName} »`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `Renommer le commerçant en « ${merchantName} »`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `Mettre à jour ${fieldName} sur « ${fieldValue} »`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `Marquer comme « ${reimbursable ? 'remboursable' : 'non remboursable'} »`,
                ruleSummarySubtitleBillable: (billable: boolean) => `Marquer comme « ${billable ? 'facturable' : 'non refacturable'} »`,
                matchType: 'Type de correspondance',
                matchTypeContains: 'Contient',
                matchTypeExact: 'Correspond exactement',
                duplicateRuleTitle: 'Une règle similaire existe déjà',
                duplicateRulePrompt: (conditionName: string) => `Votre règle existante « ${conditionName} » aura la priorité sur celle-ci. Enregistrer quand même ?`,
                saveAnyway: 'Enregistrer quand même',
                applyToExistingUnsubmittedExpenses: 'Appliquer aux dépenses non soumises existantes',
                findRule: 'Règle de recherche de commerçant',
                expenseDefaultsTitle: 'Paramètres par défaut des dépenses',
                expenseDefaultsSubtitle: 'Mettre à jour les champs sans que le déclarant ne fasse quoi que ce soit',
                ifAnyExpenseMatches: 'Si une dépense correspond :',
                thenApplyFollowingDefaults: 'Appliquez ensuite les valeurs par défaut suivantes :',
                vendorUnavailable: 'Fournisseur indisponible',
                confirmErrorCategory: 'Veuillez sélectionner une catégorie',
                confirmErrorCondition: 'Veuillez ajouter au moins une condition',
                confirmErrorConditionAndDefault: 'Ajoutez au moins une condition et appliquez au moins une valeur par défaut',
                createRuleFromExpenseAction: 'Créer une règle',
                createRuleFromExpensePrompt: 'pour appliquer vos modifications à toutes les dépenses qui correspondent à vos critères.',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: 'Compagnies aériennes',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: 'Alcool et bars',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon et librairies',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: 'Automobile',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: 'Locations de voitures',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: 'Restauration',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: 'Carburant et gaz',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: 'Secteur public et organisations à but non lucratif',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: 'Courses',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: 'Salles de sport et fitness',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: 'Santé',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: 'Hôtels',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: 'Internet et téléphone',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: 'Fournitures de bureau',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: 'Parking et péages',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: 'Services professionnels',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: 'Vente au détail',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: 'Expédition et livraison',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: 'Logiciel',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: 'Transports en commun et VTC',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: 'Agences de voyage',
                },
                dateMatchTypeOn: 'Activé',
                dateMatchTypeBefore: 'Avant',
                dateMatchTypeAfter: 'Après',
                hasOrDoesNotHave: 'A/Ne possède pas',
                amountMatchTypeEqualTo: 'Égal à',
                amountMatchTypeGreaterThan: 'Supérieur à',
                amountMatchTypeLessThan: 'Inférieur à',
                cardClearsAmountTitle: 'Supprimer le montant par défaut ?',
                cardClearsAmountPrompt: 'Les dépenses par carte ont déjà un montant. Choisir une carte supprimera le montant par défaut de cette règle.',
                removeAmount: 'Supprimer le montant',
                amountClearsCardTitle: 'Supprimer la condition de carte ?',
                amountClearsCardPrompt: 'Les dépenses par carte ont déjà un montant. Définir un montant supprimera la condition liée à la carte pour cette règle.',
                removeCard: 'Supprimer la carte',
                savingClearsAmountPrompt: 'Les dépenses par carte ont déjà un montant. Enregistrer cette règle en supprimera le montant par défaut.',
            },
            categoryRules: {
                title: 'Règles de catégorie',
                approver: 'Approbateur',
                requireDescription: 'Description obligatoire',
                requireFields: 'Champs obligatoires',
                requiredFieldsTitle: 'Champs obligatoires',
                requiredFieldsDescription: (categoryName: string) => `Cela s’appliquera à toutes les dépenses catégorisées comme <strong>${categoryName}</strong>.`,
                requireAttendees: 'Rendre les participants obligatoires',
                descriptionHint: 'Indice de description',
                descriptionHintDescription: (categoryName: string) =>
                    `Rappeler aux employés de fournir des informations supplémentaires pour les dépenses « ${categoryName} ». Cette indication apparaît dans le champ de description des dépenses.`,
                descriptionHintLabel: 'Astuce',
                descriptionHintSubtitle: 'Astuce de pro : plus c’est court, mieux c’est !',
                maxAmount: 'Montant maximal',
                flagAmountsOver: 'Signaler les montants supérieurs à',
                flagAmountsOverDescription: (categoryName: string) => `S’applique à la catégorie « ${categoryName} ».`,
                flagAmountsOverSubtitle: 'Cela remplace le montant maximal pour toutes les dépenses.',
                expenseLimitType: 'Type de limite de dépense',
                expenseLimitTypes: {
                    expense: 'Dépense individuelle',
                    expenseSubtitle:
                        'Signaler les montants de dépense par catégorie. Cette règle remplace la règle générale de l’espace de travail pour le montant maximal de dépense. Les réservations de plusieurs jours sont évaluées selon la moyenne par nuit.',
                    daily: 'Total par catégorie',
                    dailySubtitle: 'Signaler le montant quotidien total par catégorie pour chaque note de frais.',
                },
                requireReceiptsOver: 'Requérir les reçus au-dessus de',
                requireReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Par défaut`,
                    never: 'Ne jamais exiger de reçus',
                    always: 'Toujours exiger des reçus',
                },
                requireItemizedReceiptsOver: 'Exiger des reçus détaillés supérieurs à',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Par défaut`,
                    never: 'Ne jamais exiger de reçus détaillés',
                    always: 'Toujours exiger des reçus détaillés',
                },
                defaultTaxRate: 'Taux de taxe par défaut',
                enableWorkflows: (moreFeaturesLink: string) =>
                    `Allez dans [Plus de fonctionnalités](${moreFeaturesLink}) et activez les workflows, puis ajoutez des approbations pour déverrouiller cette fonctionnalité.`,
                createNewRule: 'Créer une nouvelle règle',
                contextualFlagForReview: (amount: string) => `Si le montant est supérieur à ${amount}, signaler pour examen`,
                contextualFlagForReviewDaily: (amount: string) => `Si le total quotidien de la catégorie est supérieur à ${amount}, signaler pour examen`,
            },
            customRules: {
                title: 'Politique de dépenses',
                cardSubtitle: 'Téléversez votre politique de dépenses pour que chacun sache ce qu’il peut ou ne peut pas dépenser.',
                policyDocument: 'Document de politique',
                policyText: 'Texte de politique',
            },
            spendRules: {
                title: 'Dépenser',
                subtitle: 'Approuvez ou refusez les transactions Carte Expensify en temps réel.',
                defaultRuleDescription: 'Toutes les cartes',
                block: 'Bloquer',
                defaultRuleTitle: 'Catégories : services pour adultes, DAB, jeux d’argent, transferts d’argent',
                builtInProtectionModal: {
                    title: 'Les Cartes Expensify offrent une protection intégrée – en permanence',
                    description: `Expensify refuse toujours ces dépenses :

  • Services pour adultes
  • DAB
  • Jeux d’argent
  • Transferts d’argent

Ajoutez davantage de règles de dépenses pour protéger la trésorerie de l’entreprise.`,
                },
                addSpendRule: 'Ajouter une règle de dépense',
                cardPageTitle: 'Carte',
                cardsSectionTitle: 'Cartes',
                chooseCards: 'Choisir des cartes',
                saveRule: 'Enregistrer la règle',
                allow: 'Autoriser',
                spendRuleSectionTitle: 'Règles de dépense',
                addMerchant: 'Ajouter un commerçant',
                merchantContains: 'Le commerçant contient',
                merchantExactlyMatches: 'Le commerçant correspond exactement',
                noBlockedMerchants: 'Aucun commerçant bloqué',
                addMerchantToBlockSpend: 'Ajouter un commerçant pour bloquer les dépenses',
                noAllowedMerchants: 'Aucun commerçant autorisé',
                addMerchantToAllowSpend: 'Ajouter un commerçant pour autoriser les dépenses',
                matchType: 'Type de correspondance',
                matchTypeContains: 'Contient',
                matchTypeExact: 'Correspond exactement',
                maxAmount: 'Montant maximal',
                maxAmountCurrencyMismatchTitle: 'Incohérence de devise',
                maxAmountCurrencyMismatchPrompt: 'Pour définir un montant maximal, sélectionnez des cartes qui sont réglées dans la même devise.',
                reviewSelectedCards: 'Examiner les cartes sélectionnées',
                summaryMoreCount: ({summary, count}: {summary: string; count: number}) => (count > 0 ? `${summary}, +${count} de plus` : summary),
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: 'Appliquez au moins une règle de dépense à une carte',
                confirmErrorCardRequired: 'La carte est un champ obligatoire',
                confirmErrorApplyAtLeastOneSpendRule: 'Appliquez au moins une règle de dépense',
                categories: 'Catégories',
                merchants: 'Commerçants',
                noAvailableCards: 'Toutes les cartes ont déjà une règle',
                noAvailableCardsSubtitle: 'Modifier une règle de carte existante pour apporter des changements',
                noCardsIssuedTitle: 'Aucune Carte Expensify émise',
                noCardsIssuedSubtitle: 'Émettre des cartes Expensify pour créer des règles de dépense',
                max: 'Max',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: 'Compagnies aériennes',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: 'Alcool et bars',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon et les librairies',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: 'Automobile',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: 'Locations de voiture',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: 'Restauration',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: 'Carburant et gaz',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: 'Secteur public et organisations à but non lucratif',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: 'Courses',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: 'Salles de sport et fitness',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: 'Santé',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: 'Hôtels',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: 'Internet et téléphone',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: 'Fournitures de bureau',
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: 'Parking et péages',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: 'Services professionnels',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: 'Vente au détail',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: 'Expédition et livraison',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: 'Logiciel',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: 'Transports en commun et VTC',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: 'Agences de voyages',
                },
                editRuleTitle: 'Modifier la règle',
                deleteRule: 'Supprimer la règle',
                deleteRuleConfirmation: 'Êtes-vous sûr de vouloir supprimer cette règle ?',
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Bloqué' : 'Autorisé'} ${shownCount > 1 ? 'commerçants' : 'commerçant'}: ${merchants}${hiddenCount > 0 ? `, +${hiddenCount} de plus` : ''}`,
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Bloqué' : 'Autorisé'} ${shownCount > 1 ? 'catégories' : 'catégorie'}: ${categories}${hiddenCount > 0 ? `, +${hiddenCount} de plus` : ''}`,
                defaultRuleSummary: 'Catégories incluant les services pour adultes, les distributeurs automatiques, les jeux d’argent et les transferts d’argent',
                findRule: 'Trouver une règle',
                defaultSection: 'Par défaut',
                customRulesSection: 'Règles personnalisées',
                tableColumnType: 'Type',
                tableColumnCard: 'Carte',
                tableColumnRule: 'Règle',
                cardRulesUpsell: {
                    title: 'Obtenez la Carte Expensify et contrôlez les dépenses',
                    subtitle:
                        'Avec la Carte Expensify, vous pouvez définir des règles de dépense maximale, bloquer ou autoriser certains commerçants ou types d’achats. Vous bénéficiez aussi de 2 % de remise en espèces.',
                    cta: 'Obtenir la carte',
                },
                restrictCardSpendTitle: 'Limiter les dépenses de la carte',
                setRestrictions: 'Définir des restrictions',
                merchantRestrictions: 'Restrictions du commerçant',
                blockedMerchant: 'Commerçant bloqué',
                blockedMerchantTypes: 'Types de marchands bloqués',
                maxAmountAbove: ({amount}: {amount: string}) => `au-dessus de ${amount}`,
                restrictMerchants: 'Restreindre les marchands',
                merchantTypes: 'Types de marchands',
                allowedMerchants: 'Commerçants autorisés',
                allowedMerchantTypes: 'Types de marchands autorisés',
                blockedMerchants: 'Commerçants bloqués',
                currencies: 'Devises',
                permittedCurrencies: 'Devises autorisées',
                allCurrencies: 'Toutes les devises',
                settlementCurrencyPermittedSubtitle: 'La devise de règlement de la carte est toujours autorisée',
                currenciesCurrencyMismatchTitle: 'Incohérence de devise',
                currenciesCurrencyMismatchPrompt: 'Pour définir des devises préférées, sélectionnez les cartes qui sont réglées dans la même devise.',
                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `Autorisé ${shownCount > 1 ? 'devises' : 'devise'} : ${currencies}${hiddenCount > 0 ? `, +${hiddenCount} de plus` : ''}`,
                defaultRulesCannotBeDeleted: 'Les règles par défaut ne peuvent pas être supprimées',
                tags: 'Tags',
                multipleConditions: 'Conditions multiples',
            },
            agentRules: {
                title: 'Règles d’agent',
                subtitle: 'Définissez des règles pour déterminer comment les agents IA gèrent les dépenses dans cet espace de travail.',
                enforcedBy: 'Les règles des agents sont appliquées par',
                ruleBotName: 'RuleBot',
                addRule: 'Ajouter une règle d’agent',
                findRule: 'Rechercher une règle d’agent',
                addRuleTitle: 'Ajouter une règle',
                newRuleTitle: 'Nouvelle règle',
                editRuleTitle: 'Modifier la règle',
                deleteRule: 'Supprimer la règle',
                deleteRuleConfirmation: 'Voulez-vous vraiment supprimer cette règle ?',
                unableToRemoveTitle: 'Suppression impossible',
                unableToRemovePrompt: (rulesRoute: string) =>
                    `Les <a href="${rulesRoute}">règles d’agent</a> appliquées par RuleBot doivent d’abord être supprimées de votre espace de travail avant que vous puissiez retirer cet agent.`,
                unableToCloseAccountTitle: 'Impossible de fermer le compte',
                unableToCloseAccountPrompt: (rulesRoute: string) =>
                    `Les <a href="${rulesRoute}">règles d’agent</a> appliquées par RuleBot doivent d’abord être supprimées de votre espace de travail avant que vous puissiez fermer ce compte.`,
                unableToDeleteAgentTitle: 'Impossible de supprimer l’agent',
                unableToDeleteAgentPrompt: (rulesRoute: string) =>
                    `Les <a href="${rulesRoute}">règles d’agent</a> appliquées par RuleBot doivent d’abord être supprimées de votre espace de travail avant que vous puissiez supprimer cet agent.`,
                unableToChangeRoleTitle: 'Impossible de changer le rôle',
                unableToChangeRolePrompt: (rulesRoute: string) =>
                    `Les <a href="${rulesRoute}">règles d’agent</a> appliquées par RuleBot doivent d’abord être supprimées de votre espace de travail avant que vous puissiez changer le rôle de cet agent.`,
                describeRuleTitle: 'Décrivez la règle que votre agent IA doit suivre',
                describeRuleHeadline: 'Décrivez votre règle',
                disclaimer: 'Les agents IA peuvent faire des erreurs.',
                agentCreatedTitle: 'RuleBot a été ajouté à votre espace de travail !',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>Pour appliquer vos règles d’agent, nous avons créé un agent pour vous et l’avons ajouté comme administrateur de votre espace de travail.<br><br>Modifiez les détails de votre agent dans <a href="${agentsRoute}">Compte &gt; Agents</a>.</muted-text>`,
                suggestionsTab: 'Suggestions',
                writeTab: 'Personnalisé',
                findSuggestion: 'Trouver une règle',
                emptySuggestionsTitle: 'Aucune suggestion disponible',
                emptySuggestionsSubtitle: 'Essayez d’écrire votre propre règle.',
                revampSubtitle: 'Décrivez des règles flexibles qui s’exécutent quand vous en avez besoin.',
                describeRuleForConcierge: 'Décrivez votre règle et Concierge la créera',
                gotIt: 'Compris',
                createRule: 'Créer une règle',
                saveAnyway: 'Enregistrer quand même',
                checkingRule: 'Vérification de votre règle...',
                fallbackBanner:
                    'Ce n’est pas une règle standard, nous avons donc rédigé une règle d’agent. Les règles d’agent s’exécutent lorsqu’une dépense ou une note de frais est créée ou mise à jour.',
                fallbackBannerWithExplanation: (explanation: string) =>
                    `Ce n’est pas une règle standard, nous avons donc rédigé une règle d’agent. Les règles d’agent s’exécutent lorsqu’une dépense ou une note de frais est créée ou mise à jour. ${explanation}`,
            },
            tabs: {
                general: 'Général',
                cardRestrictions: 'Restrictions de carte',
                expenseDefaults: 'Paramètres par défaut des dépenses',
                requireFields: 'Exigences des champs',
                flagForReview: 'Marquer pour examen',
                agents: 'Agents',
            },
            bulkActions: {
                deleteMultiple: () => ({
                    one: 'Supprimer la règle',
                    other: 'Supprimer les règles',
                }),
                deleteMultipleConfirmation: () => ({
                    one: 'Voulez-vous vraiment supprimer cette règle ?',
                    other: 'Voulez-vous vraiment supprimer ces règles ?',
                }),
            },
            generalTab: {
                title: 'Règles de base',
                subtitle: 'Règles courantes pour contrôler les dépenses',
                expensesOlderThan: 'Signaler les dépenses antérieures à',
                expensesAboveAmount: 'Marquer les dépenses au-dessus d’un montant',
                flagReceiptLineItems: 'Signaler les lignes de reçu',
                receiptRequirements: 'Exiger des reçus',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `Dépense simple au-dessus de ${regularAmount}, détaillée au-dessus de ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `Tarif normal au-dessus de ${regularAmount}, ne pas exiger de ventilation`;
                    }
                    if (itemizedAmount) {
                        return `Ne pas exiger de dépense standard, détailler au-delà de ${itemizedAmount}`;
                    }
                    return 'Ne pas exiger de reçus';
                },
                requireFieldsForAllExpenses: 'Rendre les champs obligatoires pour toutes les dépenses',
                cashExpenses: 'Dépenses en espèces',
                cashExpensesReimbursableByDefault: 'Remboursable par défaut',
                cashExpensesNonReimbursableByDefault: 'Non remboursable par défaut',
                cashExpensesAlwaysReimbursable: 'Toujours remboursable',
                cashExpensesAlwaysNonReimbursable: 'Toujours non remboursable',
                billableExpenses: 'Dépenses refacturables',
                billableExpensesBillable: 'Dépenses en espèces et par carte bancaire facturables',
                billableExpensesNonBillable: 'Espèces et carte de crédit non facturables',
            },
            requireReceipts: {
                title: 'Exiger des reçus',
                description: 'Exiger des reçus lorsque la dépense dépasse ce montant, sauf si une règle de catégorie le remplace.',
                requireReceipt: 'Reçu obligatoire',
                requireItemizedReceipt: 'Exiger un reçu détaillé',
                requireAboveAmount: 'Exiger un montant supérieur',
                saveRule: 'Enregistrer la règle',
                emptyAmountError: 'Saisissez un montant valide avant d’enregistrer',
                receiptAmountGreaterThanItemizedError: 'Le montant du reçu requis ne peut pas être supérieur au montant du reçu détaillé requis.',
            },
            requireFields: {title: 'Rendre les champs obligatoires pour toutes les dépenses', category: 'Catégorie', tag: 'Tag', save: 'Enregistrer la règle'},
            newRule: {
                title: 'Nouvelle règle',
                subtitle: 'Que voulez-vous faire ?',
                startWithTemplate: 'Commencer avec un modèle',
                restrictCardSpend: 'Limiter les dépenses de la carte',
                restrictCardSpendDescription: 'Bloquer ou limiter les dépenses au point de vente',
                applyExpenseDefaults: 'Appliquer les valeurs de dépense par défaut',
                applyExpenseDefaultsDescription: 'Mettre à jour les champs automatiquement',
                flagForReview: 'Marquer pour examen',
                flagForReviewDescription: 'Avertir lorsque vos conditions sont remplies',
                requireFields: 'Exiger des champs',
                requireFieldsDescription: 'Reçus, catégories, etc.',
                describeItBelow: 'Ou décrivez-la simplement ci-dessous',
                describeRulePlaceholder: 'Bloquer toutes les dépenses supérieures à 2 000 $',
                selectTemplateOrDescribe: 'Sélectionnez un modèle ou décrivez une règle pour continuer',
                describe: 'Décrire',
                describeRule: 'Décrivez votre règle avec vos propres mots et Concierge la créera pour vous',
                describeRuleInputLabel: 'Décrivez la règle',
                promptErrors: {
                    unsupported: 'Cette règle n’est pas encore prise en charge — nous y travaillons. Essayez une autre règle pour le moment.',
                    unintelligible: 'Essayez de formuler votre règle ainsi : si les dépenses dépassent 100 $, exigez un reçu.',
                    multipleRules: 'Une règle à la fois, s’il vous plaît — essayez de décrire une seule règle, comme : bloquer les achats en magasin sur toutes les cartes.',
                    categoryHasRule: 'Cette catégorie a déjà une règle. Modifiez la règle existante ou décrivez une règle pour une autre catégorie.',
                },
                impossible: {
                    noTrigger: 'Les règles ne peuvent pas commencer à partir de cet événement.',
                    noCapability: 'Les règles ne peuvent pas faire cela.',
                    missingData: 'Expensify n’a pas ces informations.',
                    retroactive: 'Les règles ne s’appliquent qu’aux nouvelles activités.',
                    historyLimit: 'Les règles ne peuvent pas remonter aussi loin dans le temps.',
                    useSuggestion: 'Utiliser la suggestion',
                    explanationWithSuggestion: (explanation: string) => `${explanation} Essayez plutôt la suggestion ci-dessous :`,
                    quotedSuggestion: (suggestedPrompt: string) => `« ${suggestedPrompt} »`,
                    createAnyway: 'Créer quand même',
                },
            },
            expenseDefaultsTable: {
                tableColumnType: 'Type',
                tableColumnCondition: 'Condition',
                tableColumnRule: 'Règle',
                findRule: 'Trouver une règle',
                rename: 'Renommer',
                update: 'Mettre à jour',
                merchantTypeIs: (merchantType: string) => `Le type de commerçant est « ${merchantType} »`,
                categoryIs: (category: string) => `La catégorie est « ${category} »`,
                tagIs: (tag: string) => `Le tag est « ${tag} »`,
                merchantContains: (merchant: string) => `Le commerçant contient « ${merchant} »`,
                merchantExactlyMatches: (merchant: string) => `Le commerçant correspond exactement à « ${merchant} »`,
                currencyIs: (currency: string) => `La devise est « ${currency} »`,
                cardIs: (card: string) => `La carte est « ${card} »`,
                taxRateIs: (taxRate: string) => `Le taux de taxe est « ${taxRate} »`,
                submitterIs: (submitter: string) => `Le déclarant est « ${submitter} »`,
                reimbursableIs: (reimbursable: string) => `Remboursable est « ${reimbursable} »`,
                billableIs: (billable: string) => `Facturable est « ${billable} »`,
                dateIs: (comparison: string) => `La date est ${comparison}`,
                amountIs: (comparison: string) => `Le montant est ${comparison}`,
                hasValue: (value: string) => `A pour valeur « ${value} »`,
                doesNotHaveValue: (value: string) => `N’inclut pas « ${value} »`,
            },
            merchantTypeRule: {merchantType: 'Type de marchand', saveRule: 'Enregistrer la règle', confirmErrorCategory: 'Veuillez sélectionner une catégorie.'},
            requireFieldsTable: {
                tableColumnType: 'Type',
                tableColumnCondition: 'Condition',
                tableColumnRule: 'Règle',
                findRule: 'Rechercher une règle',
                conditionCategoryIs: (category: string) => `La catégorie est « ${category} »`,
                requireDescription: 'Description obligatoire',
                requireAttendees: 'Participants obligatoires',
                requireItemizedReceipt: 'Exiger un reçu détaillé',
                requireItemizedReceiptOver: (amount: string) => `Exiger un reçu détaillé au-delà de ${amount}`,
                requireReceiptOver: (amount: string) => `Exiger un reçu au‑delà de ${amount}`,
                requireReceipt: 'Reçu obligatoire',
                doNotRequireReceipt: 'Ne pas exiger de reçu',
                doNotRequireItemizedReceipt: 'Ne pas exiger de reçu détaillé',
                typeLabel: 'Exiger',
            },
            requireFieldsEmptyState: {
                title: 'Identifiez les informations manquantes dès le départ',
                subtitle: 'Rendre les champs de dépenses obligatoires ou facultatifs pour des catégories spécifiques.',
                cta: 'Créer une règle d’obligation de champ',
            },
            requireFieldsRule: {
                title: 'Exigences des champs',
                subtitle: 'Rendre certains champs de dépense obligatoires ou renoncer à les exiger.',
                itemizedReceipt: 'Reçu détaillé',
                saveRule: 'Enregistrer la règle',
                confirmErrorCategory: 'Veuillez sélectionner une catégorie.',
                requireDirection: 'Exiger',
                doNotRequireDirection: 'Ne pas exiger',
                doTheFollowing: 'Faites ce qui suit :',
                confirmErrorDoNotRequireField: 'Veuillez sélectionner au moins un champ.',
                receiptDisabledWhenItemizedRequired: 'Les reçus sont toujours obligatoires lorsque les reçus détaillés sont également obligatoires.',
                itemizedDisabledWhenReceiptWaived: 'Les reçus détaillés ne sont pas requis si aucun reçu n’est requis.',
            },
            flagForReviewTable: {
                tableColumnType: 'Type',
                tableColumnCondition: 'Condition',
                tableColumnRule: 'Règle',
                findRule: 'Rechercher une règle',
                typeLabel: 'Signaler',
                conditionCategoryAndAmount: (category: string, amount: string) => `La catégorie est « ${category} » et le montant est supérieur à ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `La catégorie est « ${category} » et le total quotidien de la catégorie est supérieur à ${amount}`,
                flagForReview: 'Marquer pour examen',
            },
            flagForReviewEmptyState: {
                title: 'Mettre en avant les dépenses qui nécessitent un examen plus approfondi',
                subtitle: 'Alertez les approbateurs lorsque certaines dépenses méritent un examen supplémentaire.',
                cta: 'Créer une règle de signalement',
            },
            flagForReviewRule: {
                title: 'Marquer pour examen',
                subtitle: 'Avertir les approbateurs lorsque les conditions suivantes sont remplies.',
                saveRule: 'Enregistrer la règle',
                confirmErrorCategory: 'Veuillez sélectionner une catégorie.',
                confirmErrorAmount: 'Veuillez saisir un montant.',
                thenFlagForReview: 'Puis signaler pour examen lorsque :',
                thenDoTheFollowing: 'Puis procédez comme suit :',
                flagType: 'Type de signalement',
                flagTypeWarning: 'Avertissement',
                flagTypeWarningDescription: 'Le déclarant sera averti, mais pourra toujours soumettre la dépense',
            },
            agentRulesEmptyState: {
                title: 'Aucune règle d’agent ajoutée',
                subtitle: 'Créez une règle pour automatiser les politiques de votre espace de travail.',
                cta: 'Ajouter une règle IA',
            },
            categoriesDisabledEmptyState: {title: 'Les catégories ne sont pas activées', subtitle: 'Activez les catégories pour mieux contrôler vos dépenses.'},
            taxesDisabledEmptyState: {title: 'Les taxes ne sont pas activées', subtitle: 'Activez les taxes pour documenter et récupérer les taxes admissibles.', cta: 'Activer les taxes'},
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: 'Encaisser',
                    description: 'Pour les équipes qui souhaitent automatiser leurs processus.',
                },
                corporate: {
                    label: 'Contrôle',
                    description: 'Pour les organisations ayant des exigences avancées.',
                },
                submit2026: {
                    label: 'Soumettre',
                    description: 'Pour les employés souhaitant soumettre des dépenses à leur employeur.',
                },
            },
            description: 'Choisissez l’offre qui vous convient.',
            subscriptionLink: 'En savoir plus',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `Vous vous êtes engagé à 1 membre actif sur le plan Control jusqu'à la fin de votre abonnement annuel, le ${annualSubscriptionEndDate}. Vous pourrez passer à un abonnement à l’usage et rétrograder vers le plan Collect à partir du ${annualSubscriptionEndDate} en désactivant le renouvellement automatique dans`,
                other: `Vous vous êtes engagé·e à avoir ${count} membres actifs sur le forfait Control jusqu’à la fin de votre abonnement annuel le ${annualSubscriptionEndDate}. Vous pouvez passer à un abonnement à l’usage et rétrograder vers le forfait Collect à partir du ${annualSubscriptionEndDate} en désactivant le renouvellement automatique dans`,
            }),
            subscriptions: 'Abonnements',
        },
        hr: {
            connectionsSubtitle:
                'Connectez votre système RH pour synchroniser les données des employé·es, faire correspondre automatiquement les remboursements aux bonnes personnes et garder les dépenses de votre équipe exactes, sans travail manuel.',
            alreadyConnectedTitle: 'Impossible de se connecter à plusieurs plateformes RH',
            alreadyConnectedPrompt: 'Vous devez déconnecter votre plateforme RH actuelle avant d’en connecter une autre.',
            connectionDescription: (providerName: string) => `Connectez ${providerName} pour synchroniser les approbations des employés avec votre espace de travail.`,
            providerApprovalMode: (providerName: string) => `Mode d'approbation ${providerName}`,
            providerFinalApprover: (providerName: string) => `Approbateur final ${providerName}`,
            syncing: 'Synchronisation des employés',
            approvalModeDescription: (providerName: string) => `Les membres et les responsables sont configurés pour se synchroniser avec ${providerName}.`,
            approvalModeDescriptions: {
                basic: 'Tous les utilisateurs soumettent à une seule personne pour traitement et approbation.',
                manager: (providerName: string) => `Les employé·e·s soumettent leurs rapports à leur responsable direct configuré dans ${providerName}.`,
                custom: 'Je configurerai manuellement les circuits de validation dans Expensify.',
            },
            syncStageName: (stage: PolicyConnectionSyncStage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return 'Synchronisation des employés Gusto';
                    case 'gustoSyncLoadData':
                        return 'Chargement des données depuis Gusto';
                    case 'gustoSyncProvisioning':
                        return 'Affectation des employés à la politique';
                    case 'zenefitsSyncTitle':
                        return 'Synchronisation des employés TriNet';
                    case 'zenefitsSyncLoadData':
                        return 'Chargement des données depuis TriNet';
                    case 'zenefitsSyncProvisioning':
                        return 'Affectation des employés à la politique';
                    case 'jobDone':
                        return 'En attente du chargement des données importées';
                    default: {
                        return `Traduction manquante pour l'étape : ${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 employé',
                    other: (count: number) => `${count} employés`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Connecté. ${setupLink ? `<a href="${setupLink}">Terminer la configuration</a>` : 'Terminer la configuration'} pour importer les employés.</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: 'Groupes',
                    description: 'Choisissez les groupes d’employés que vous souhaitez synchroniser avec cet espace de travail',
                    staleSelectionError: (providerName: string) =>
                        `Certains des groupes que vous avez sélectionnés n’existent plus dans ${providerName}, donc leurs employés ont cessé de se synchroniser.`,
                    updateSelectionLink: 'Mettez à jour vos groupes.',
                    noGroupsFound: 'Aucun groupe trouvé',
                    noGroupsFoundDescription:
                        'Il n’y a aucun groupe à sélectionner pour le moment. Enregistrez sans groupe sélectionné pour synchroniser tous les employés, ou synchronisez à nouveau la connexion une fois que de nouveaux groupes existent.',
                    unnamedGroup: (groupID: string) => `Groupe sans nom (${groupID})`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle:
                'Connectez votre système de recrutement pour synchroniser les données des candidats, faire correspondre automatiquement les remboursements aux bonnes personnes et maintenir des dépenses d’équipe exactes sans travail manuel.',
            alreadyConnectedTitle: 'Impossible de se connecter à plusieurs plateformes ATS',
            alreadyConnectedPrompt: 'Vous devez déconnecter votre ATS actuel avant d’en connecter un autre.',
            syncing: 'Synchronisation des candidats',
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Connecté. ${setupLink ? `<a href="${setupLink}">Terminer la configuration</a>` : 'Terminer la configuration'} pour importer des candidats.</muted-text-label>`,
            importSettings: 'Paramètres d’importation',
            defaultApprover: 'Approbateur par défaut',
            approverFields: {recruiter: 'Recruteur', recruitingCoordinator: 'Coordinateur recrutement', hiringManager: 'Responsable du recrutement'},
            filters: {
                description: (providerName: string) =>
                    `Sélectionnez quels membres sont importés depuis ${providerName}. Vous pouvez choisir selon les étapes de poste, les tags et les bureaux.`,
                stages: {
                    title: 'Étape de recrutement',
                    description: 'Choisissez l’étape du poste des candidat·es que vous souhaitez synchroniser avec cet espace de travail',
                    toggleTitle: 'Étapes du poste',
                    allSelected: 'Toutes les étapes du poste',
                },
                tags: {
                    title: 'Tag',
                    description: 'Choisissez les tags de candidats que vous souhaitez synchroniser avec cet espace de travail',
                    toggleTitle: 'Tags',
                    allSelected: 'Tous les tags',
                },
                offices: {
                    title: 'Bureau',
                    description: 'Choisissez les bureaux des candidats que vous souhaitez synchroniser avec cet espace de travail',
                    toggleTitle: 'Bureaux',
                    allSelected: 'Tous les bureaux',
                },
                enableJobStagesOrTags: 'Sélectionnez au moins une étape de poste ou un tag pour continuer',
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 candidat',
                    other: (count: number) => `${count} candidat·s`,
                }),
            },
            approverField: `Premier approbateur`,
            finalApprover: `Approbateur final`,
            finalApproverOptional: 'Approbateur final (facultatif)',
            approvalModeDescription: (providerName: string) => `Définissez l’approbateur pour les nouveaux membres importés de ${providerName} vers Expensify.`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `leur ${fieldNames.slice(0, -1).join(', ')}, ou leur ${lastFieldName}` : `soit leur ${fieldNames.join('ou leur')}`;
                return `Choisissez le premier approbateur pour vos candidats : ${fieldList} assigné dans ${providerName}.`;
            },
            approvalModeDescriptions: {
                basic: 'Choisir un seul approbateur',
                advanced: `Le recruteur ou le coordinateur du candidat devient la personne qui approuve ses dépenses`,
                custom: 'Définir manuellement les approbateurs dans Expensify',
            },
        },
        merge: {
            syncNow: 'Synchroniser maintenant',
            disconnect: 'Déconnecter',
            disconnectTitle: (providerName: string) => `Déconnecter ${providerName}`,
            disconnectPrompt: (providerName: string) => `Êtes-vous sûr de vouloir déconnecter ${providerName} ?`,
            lastSync: (relativeDate: string) => `Dernière synchronisation ${relativeDate}`,
            notSync: 'Non synchronisé',
            syncError: (providerName: string) => `Impossible de se connecter à ${providerName}`,
            authenticationError: (providerName: string) => `Connexion à ${providerName} impossible en raison d'une connexion expirée.`,
            reconnect: 'Reconnect',
            reconnectLink: 'Reconnectez-vous.',
            notSet: 'Non défini',
            completeSetup: 'Terminer la configuration',
            approvalMode: "Mode d'approbation",
            finalApprover: 'Approbateur final',
            approvalModes: {
                basic: 'Approbation simple',
                manager: 'Approbation du responsable',
                custom: 'Approbation personnalisée',
                advanced: 'Approbation avancée',
            },
            approvalModeWarningTitle: 'Changer le mode d’approbation ?',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Êtes-vous sûr·e de vouloir modifier le mode d’approbation de cet espace de travail ? En savoir plus sur les différents modes de workflow compatibles avec ${providerName} sur notre <a href="${helpSiteURL}">site d’aide</a>.`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `La modification du mode d’approbation effacera tous les workflows d’approbation existants. En savoir plus sur les différents modes de workflow activés par ${providerName} sur notre <a href="${helpSiteURL}">site d’aide</a>.`,
            approvalModeWarningConfirm: 'Modifier le mode d’approbation',
            syncingModalTitle: 'Votre connexion est en cours de synchronisation',
            syncingModalDescription: 'La première connexion peut prendre un certain temps. Vous serez informé de toute erreur.',
            syncLimitReached: {title: 'Réessayez demain', prompt: "Vous avez atteint votre limite de synchronisation pour aujourd'hui."},
            syncResults: {
                title: (provider: string) => `Synchronisation ${provider} terminée`,
                successTitle: (provider: string) => `Connexion à ${provider} synchronisée avec succès !`,
                added: 'Ajouté',
                removed: 'Supprimé',
                skipped: 'Ignoré',
            },
        },
        emptyDomain: {
            title: 'Renforcez votre sécurité avec des domaines',
            subtitle: 'Obligez les membres de votre domaine à se connecter via l’authentification unique, restreignez la création d’espaces de travail, et plus encore.',
        },
        campfire: {
            campfireSetup: 'Configuration de Campfire',
            enterCredentials: 'Saisissez votre clé API Campfire',
            howToFindAPIKey:
                '<strong>Recherche de votre clé API.</strong><ol><li>Connectez-vous à Campfire</li><li>Accédez à Paramètres -> Clés API</li><li>Créez une clé API</li><li>Collez la clé API ci-dessous</li></ol>',
            entity: 'Entité',
            entitySelectDescription: 'Choisissez l’entité dans Campfire depuis laquelle vous souhaitez importer des données.',
            noEntitiesFound: 'Aucune entité trouvée',
            noEntitiesFoundDescription: 'Veuillez ajouter une entité dans Campfire et synchroniser à nouveau la connexion',
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans Campfire et synchroniser de nouveau la connexion',
            importDescription: 'Choisissez les configurations de codage à importer depuis Campfire.',
            accountTypesDescription: 'Vos comptes Campfire seront importés en tant que catégories.',
            enableNewAccountsTitle: 'Activer les nouveaux comptes importés',
            enableNewAccountsDescription: 'Les nouveaux comptes Campfire seront disponibles en tant que catégories.',
            dimensionsImport: 'Toutes les dimensions Campfire sont importées en tant que tags',
            exportDescription: 'Configurer l’exportation des données Expensify vers Campfire.',
            exportReimbursable: {label: 'Exporter les dépenses remboursables au format', values: {VENDOR_BILL: {label: 'Factures fournisseurs'}}},
            exportDate: {
                label: 'Date de la facture fournisseur',
                description: 'Utiliser cette date lors de l’export des notes de frais vers Campfire.',
                values: {
                    LAST_EXPENSE: {label: 'Date de la dernière dépense', description: 'Date de la dépense la plus récente sur la note de frais.'},
                    REPORT_EXPORTED: {label: 'Date d’exportation', description: 'Date à laquelle la note de frais a été exportée vers Campfire.'},
                    REPORT_SUBMITTED: {label: 'Date de soumission', description: 'Date à laquelle la note de frais a été soumise pour approbation.'},
                },
            },
            exportNonReimbursable: {label: 'Exporter les dépenses de carte de société en', values: {JOURNAL_ENTRY: {label: 'Écritures comptables'}}},
            defaultCompanyCardVendor: {
                label: 'Fournisseur par défaut pour toutes les cartes de l’entreprise',
                description: 'Choisissez un fournisseur Campfire par défaut pour les dépenses qui ne correspondent pas automatiquement.',
            },
            companyCardAccount: {label: 'Compte de carte d’entreprise', description: 'Choisissez où exporter les transactions de carte d’entreprise.'},
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: 'Veuillez ajouter des comptes dans Campfire et synchroniser à nouveau la connexion',
            autoSyncDescription: 'Synchronisez Campfire et Expensify automatiquement, chaque jour. Les notes de frais se synchronisent en temps réel.',
            accountingMethods: {
                label: 'Méthode d’exportation',
                description: 'Choisissez quand exporter les dépenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’engagement',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses hors poche seront exportées une fois approuvées définitivement',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses hors poche seront exportées une fois payées',
                },
            },
            syncReimbursedReports: 'Synchroniser les notes de frais remboursées',
            syncReimbursedReportsDescription: 'Lorsqu’une note de frais est payée par virement ACH, un paiement de facture sera généré sur ce compte.',
            billPaymentAccount: {
                label: 'Compte de paiement des factures',
                description: 'Choisissez le compte de compensation des crédits Campfire lorsque Expensify marque une facture comme payée.',
            },
            syncExpensifyCardSettlements: 'Synchroniser les règlements de Carte Expensify',
            settlementAccount: {label: 'Compte de règlement de la Carte Expensify', description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Campfire.'},
            syncTravelBillingSettlements: 'Synchroniser les règlements de facturation de voyage consolidés',
            travelBillingSettlementAccount: {
                label: 'Compte de règlement de facturation de voyage consolidée',
                description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Campfire.',
            },
            travelBillingPayableAccount: {label: 'Compte fournisseur de facturation de voyage consolidée'},
            exportToMultipleAccounts: 'Configurer l’exportation vers plusieurs comptes',
            cardProgramAccount: {
                label: 'Compte du programme de carte',
                description: 'Remplacer le compte de l’espace de travail pour ces programmes de cartes.',
                descriptionLevel2: 'Remplacer le compte de l’espace de travail pour ce programme de carte.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Tous les programmes utilisent le compte par défaut';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programme avec compte personnalisé`;
                    }
                    return `${customAccountsCount} programmes avec comptes personnalisés`;
                },
            },
            cardAccount: {
                label: 'Compte par carte',
                description: 'Remplacez le compte de programme pour des cartes individuelles.',
                descriptionLevel2: 'Remplacer le compte de programme pour ces cartes.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Toutes les cartes utilisent des comptes de programme';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} carte avec un compte personnalisé`;
                    }
                    return `${customAccountsCount} cartes avec comptes personnalisés`;
                },
            },
        },
        digits: {
            entity: 'Entité',
            updateCurrencyTitle: 'Mettre à jour la devise de l’espace de travail ?',
            updateCurrencyPrompt: 'Digits n’est actuellement disponible que pour les entreprises basées aux États-Unis qui opèrent en USD.',
            importDescription: 'Choisissez quelles configurations Digits importer.',
            accountTypesDescription: 'Vos comptes Digits seront importés en tant que catégories.',
            enableNewAccountsTitle: 'Activer les nouveaux comptes importés',
            enableNewAccountsDescription: 'Les nouveaux comptes Digits seront disponibles en tant que catégories.',
            dimensionsImport: 'Toutes les dimensions Digits sont importées en tant que tags.',
            departments: 'Services',
            exportDescription: 'Configurer l’exportation des données Expensify vers Digits.',
            exportReimbursable: {label: 'Exporter les dépenses remboursables en tant que', values: {VENDOR_BILL: {label: 'Factures fournisseurs'}}},
            exportDate: {
                label: 'Date de facture fournisseur',
                description: 'Utiliser cette date lors de l’exportation des notes de frais vers Digits.',
                values: {
                    LAST_EXPENSE: {label: 'Date de la dernière dépense', description: 'Date de la dépense la plus récente sur la note de frais.'},
                    REPORT_EXPORTED: {label: 'Date d’exportation', description: 'Date d’exportation de la note de frais vers Digits.'},
                    REPORT_SUBMITTED: {label: 'Date de soumission', description: 'Date à laquelle la note de frais a été soumise pour approbation.'},
                },
            },
            exportNonReimbursable: {label: 'Exporter les dépenses de carte d’entreprise au format', values: {TRANSACTION: {label: 'Transactions'}}},
            defaultCompanyCardVendor: {
                label: 'Fournisseur par défaut pour toutes les cartes de l’entreprise',
                description: 'Choisissez un fournisseur Digits par défaut pour les dépenses qui ne correspondent pas automatiquement.',
            },
            companyCardAccount: {label: "Compte de carte d'entreprise", description: 'Choisissez où exporter les transactions de carte de société.'},
            noVendorsFound: 'Aucun fournisseur trouvé',
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans Digits et synchroniser à nouveau la connexion',
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: 'Veuillez ajouter des comptes bancaires ou de cartes de crédit dans Digits, puis synchroniser à nouveau la connexion',
            noBankAccountsFoundDescription: 'Veuillez ajouter des comptes bancaires dans Digits et synchroniser à nouveau la connexion',
            noPayableAccountsFoundDescription: 'Veuillez ajouter des comptes de carte de crédit ou de passif courant dans Digits, puis synchroniser de nouveau la connexion.',
            autoSyncDescription: 'Synchronisez automatiquement Digits et Expensify chaque jour. Les notes de frais se synchronisent en temps réel.',
            accountingMethods: {
                label: 'Méthode d’exportation',
                description: 'Choisissez quand exporter les dépenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilisation d’engagement',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses personnelles seront exportées une fois l’approbation finale effectuée',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses personnelles seront exportées une fois payées',
                },
            },
            syncReimbursedReports: 'Synchroniser les notes de frais remboursées',
            syncReimbursedReportsDescription: 'Lorsqu’une note de frais est payée par ACH ou marquée comme payée, un règlement de facture sera généré dans ce compte.',
            billPaymentAccount: {label: 'Compte de paiement de factures', description: 'Choisissez d’où payer les factures et nous créerons le paiement dans Digits.'},
            syncExpensifyCardSettlements: 'Synchroniser les règlements de Carte Expensify',
            settlementAccount: {label: 'Compte de règlement de la Carte Expensify', description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Digits.'},
            syncTravelBillingSettlements: 'Synchroniser les règlements de facturation de voyage consolidée',
            travelBillingSettlementAccount: {
                label: 'Compte de règlement de facturation de voyage consolidée',
                description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Digits.',
            },
            travelBillingPayableAccount: {label: 'Compte fournisseur de facturation de voyages consolidée'},
            missingSettlementAccount: (accountName: string) => `Les règlements ne seront pas synchronisés tant que vous n'aurez pas choisi le ${accountName}.`,
        },
        odoo: {
            odooSetup: 'Configuration Odoo',
            enterCredentials: 'Saisissez votre URL Odoo et votre clé API',
            howToFindAPIKey:
                '<strong>Recherche de votre clé API.</strong><ol><li>Connectez-vous à Odoo</li><li>Accédez à Mon profil -> Sécurité du compte</li><li>Cliquez sur Nouvelle clé API</li><li>Confirmez votre mot de passe, donnez un nom descriptif à votre clé et définissez Durée sur Clé persistante. Si Odoo demande une portée, choisissez RPC</li><li>Copiez la clé API depuis Odoo et collez-la ci-dessous</li></ol>',
            persistentKeyNote:
                'Seuls les administrateurs Odoo peuvent choisir une clé persistante. Les autres utilisateurs peuvent choisir au maximum 3 mois, de sorte que leur clé expire et qu’ils doivent se reconnecter avec une nouvelle clé.',
            odooURL: 'URL Odoo',
            odooURLHint: 'Par exemple, https://acme.odoo.com',
            invalidURL: 'Veuillez saisir une URL Odoo valide, par exemple https://acme.odoo.com',
            company: 'Société',
            companySelectDescription: 'Choisissez la société dans Odoo depuis laquelle vous souhaitez importer des données.',
            noCompaniesFound: 'Aucune société trouvée',
            noCompaniesFoundDescription: 'Veuillez ajouter une société dans Odoo et synchroniser à nouveau la connexion',
            importDescription: 'Choisissez les configurations de codage à importer depuis Odoo.',
            accountTypesDescription: 'Vos comptes Odoo de type charges, actifs circulants et immobilisations seront importés en tant que catégories.',
            enableNewAccountsTitle: 'Activer les nouveaux comptes importés',
            enableNewAccountsDescription: 'Les nouveaux comptes Odoo seront disponibles en tant que catégories.',
            analyticPlansImport: 'Les plans analytiques Odoo que vous activez sont importés en tant que tags',
        },
        zohoBooks: {
            organization: 'Organisation Zoho Books',
            organizationSelectDescription: 'Choisissez l’organisation dans Zoho Books à partir de laquelle vous souhaitez importer des données.',
            noOrganizationsFound: 'Aucune organisation trouvée',
            noOrganizationsFoundDescription: 'Veuillez ajouter une organisation dans Zoho Books et synchroniser à nouveau la connexion',
            multiLocationNotSupported: 'Les organisations multi-sites ne sont pas encore prises en charge',
            importDescription: 'Choisissez quelles configurations de codage importer depuis Zoho Books.',
            accountTypesDescription: 'Vos comptes Zoho Books seront importés en tant que catégories.',
            enableNewAccountsTitle: 'Activer les nouveaux comptes importés',
            enableNewAccountsDescription: 'Les nouveaux comptes Zoho Books seront disponibles en tant que catégories.',
            reportingTagsImport: 'Tous les tags de rapport Zoho Books sont importés en tant que tags',
            exportDescription: 'Configurer l’exportation des données Expensify vers Zoho Books.',
            exportReimbursable: {label: 'Exporter les dépenses remboursables au format', values: {VENDOR_BILL: {label: 'Factures fournisseurs'}}},
            exportDate: {
                label: 'Date de la facture fournisseur',
                description: 'Utiliser cette date lors de l’export des notes de frais vers Zoho Books.',
                values: {
                    LAST_EXPENSE: {label: 'Date de la dernière dépense', description: 'Date de la dépense la plus récente sur la note de frais.'},
                    REPORT_EXPORTED: {label: 'Date d’exportation', description: 'Date à laquelle la note de frais a été exportée vers Zoho Books.'},
                    REPORT_SUBMITTED: {label: 'Date de soumission', description: 'Date à laquelle la note de frais a été soumise pour approbation.'},
                },
            },
            exportNonReimbursable: {label: 'Exporter les dépenses de carte de société en', values: {EXPENSE: {label: 'Dépenses'}}},
            defaultCompanyCardVendor: {
                label: 'Fournisseur par défaut pour toutes les cartes de l’entreprise',
                description: 'Choisissez un fournisseur Zoho Books par défaut pour les dépenses qui ne correspondent pas automatiquement.',
            },
            companyCardAccount: {label: 'Compte de carte d’entreprise', description: 'Choisissez où exporter les transactions de carte d’entreprise.'},
            exportToMultipleAccounts: 'Configurer l’exportation vers plusieurs comptes',
            cardProgramAccount: {
                label: 'Compte du programme de carte',
                description: 'Remplacer le compte de l’espace de travail pour ces programmes de cartes.',
                descriptionLevel2: 'Remplacer le compte de l’espace de travail pour ce programme de carte.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Tous les programmes utilisent le compte par défaut';
                    }
                    return {
                        one: `${count} programme avec compte personnalisé`,
                        other: `${count} programmes avec comptes personnalisés`,
                    };
                },
            },
            cardAccount: {
                label: 'Compte par carte',
                description: 'Remplacez le compte de programme pour des cartes individuelles.',
                descriptionLevel2: 'Remplacer le compte de programme pour ces cartes.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Toutes les cartes utilisent des comptes de programme';
                    }
                    return {
                        one: `${count} carte avec un compte personnalisé`,
                        other: `${count} cartes avec comptes personnalisés`,
                    };
                },
            },
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans Zoho Books et synchroniser de nouveau la connexion',
            noAccountsFound: 'Aucun compte trouvé',
            noAccountsFoundDescription: 'Veuillez ajouter des comptes dans Zoho Books et synchroniser à nouveau la connexion',
            autoSyncDescription: 'Synchronisez Zoho Books et Expensify automatiquement, chaque jour. Les notes de frais se synchronisent en temps réel.',
            accountingMethods: {
                label: 'Méthode d’exportation',
                description: 'Choisissez quand exporter les dépenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: "Comptabilité d'engagement",
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses à vos frais seront exportées une fois l’approbation finale donnée',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses payées de votre poche seront exportées une fois payées',
                },
            },
            syncReimbursedReports: 'Synchroniser les notes de frais remboursées',
            syncReimbursedReportsDescription: 'Lorsqu’une note de frais est payée par ACH, un règlement de facture sera généré dans ce compte.',
            billPaymentAccount: {
                label: 'Compte de paiement de factures',
                description: 'Choisissez le compte de compensation crédité dans Zoho Books lorsque Expensify marque une facture comme payée.',
            },
            syncExpensifyCardSettlements: 'Synchroniser les règlements de Carte Expensify',
            settlementAccount: {label: 'Compte de règlement de la Carte Expensify', description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Zoho Books.'},
            syncTravelBillingSettlements: 'Synchroniser les règlements de facturation de voyages consolidés',
            travelBillingSettlementAccount: {
                label: 'Compte de règlement de facturation consolidée des déplacements',
                description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Zoho Books.',
            },
            travelBillingPayableAccount: {label: 'Compte fournisseur de facturation de voyage consolidée'},
        },
        businessCentral: {
            businessCentralSetup: 'Configuration de Dynamics 365 Business Central',
            prerequisitesTitle: 'Avant de vous connecter...',
            followSteps: 'Suivez les étapes de notre guide « Comment faire : se connecter à Dynamics 365 Business Central »',
            enterCredentials: 'Saisissez vos informations Dynamics 365 Business Central',
            helpArticle: `<muted-text>Consultez cet <a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">article d'aide</a> pour trouver ces informations.</muted-text>`,
            subsidiary: 'Filiale',
            subsidiarySelectDescription: 'Sélectionnez la filiale Dynamics 365 Business Central à synchroniser avec cet espace de travail.',
            noCompaniesFound: 'Aucune entreprise trouvée',
            noCompaniesFoundDescription: 'Veuillez ajouter une société dans Dynamics 365 Business Central et synchroniser à nouveau la connexion',
            noVendorsFoundDescription: 'Veuillez ajouter des fournisseurs dans Business Central et synchroniser à nouveau la connexion',
            importDescription: 'Choisissez quelles configurations de codage importer depuis Dynamics 365 Business Central.',
            items: 'Articles',
            enableNewCategories: 'Activer les nouvelles catégories importées',
            exportDescription: 'Configurez comment les données Expensify sont exportées vers Dynamics 365 Business Central.',
            exportDate: {
                label: 'Date de transaction',
                description: 'Utiliser cette date lors de l’exportation des notes de frais vers Dynamics 365 Business Central.',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date de la dernière dépense',
                        description: 'Date de la dépense la plus récente figurant dans le rapport.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: "Date d'exportation",
                        description: "Date d'exportation du rapport vers Dynamics 365 Business Central.",
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Date de soumission',
                        description: 'Date de soumission du rapport pour approbation.',
                    },
                },
            },
            exportReimbursable: 'Exporter les dépenses remboursables en tant que',
            exportNonReimbursable: 'Exporter les dépenses de carte d’entreprise en tant que',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: 'Journal général',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: 'Factures d’achat',
            },
            reimbursableAccount: {
                label: 'Compte des dépenses remboursables',
                description: 'Choisissez où exporter les dépenses remboursables.',
            },
            defaultCompanyCardVendor: {
                label: 'Fournisseur de carte entreprise par défaut',
                description: 'Choisissez un fournisseur Dynamics 365 Business Central par défaut pour les dépenses qui ne correspondent pas automatiquement.',
            },
            companyCardAccount: {
                label: 'Compte de carte d’entreprise',
                description: 'Choisissez où exporter les transactions de carte d’entreprise.',
            },
            exportToMultipleAccounts: 'Configurer l’exportation vers plusieurs comptes',
            cardProgramAccount: {
                label: 'Compte du programme de carte',
                description: 'Remplacer le compte de l’espace de travail pour ces programmes de cartes.',
                descriptionLevel2: 'Remplacer le compte de l’espace de travail pour ce programme de carte.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Tous les programmes utilisent le compte par défaut';
                    }
                    return {
                        one: `${count} programme avec compte personnalisé`,
                        other: `${count} programmes avec comptes personnalisés`,
                    };
                },
            },
            cardAccount: {
                label: 'Compte par carte',
                description: 'Remplacez le compte de programme pour des cartes individuelles.',
                descriptionLevel2: 'Remplacer le compte de programme pour ces cartes.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Toutes les cartes utilisent des comptes de programme';
                    }
                    return {
                        one: `${count} carte avec un compte personnalisé`,
                        other: `${count} cartes avec comptes personnalisés`,
                    };
                },
            },
            paymentMethod: {
                label: 'Mode de règlement',
                description: 'Choisissez un mode de règlement pour les factures d’achat afin que Dynamics 365 Business Central puisse les rapprocher de votre banque.',
            },
            noBankAccountsFound: 'Aucun compte bancaire trouvé',
            noBankAccountsFoundDescription: 'Veuillez ajouter des comptes bancaires dans Dynamics 365 Business Central et synchroniser à nouveau la connexion',
            noPaymentMethodsFound: 'Aucun mode de règlement trouvé',
            noPaymentMethodsFoundDescription: 'Veuillez ajouter des modes de règlement dans Dynamics 365 Business Central et synchroniser à nouveau la connexion',
            advanced: {
                autoSyncDescription: 'Synchronisez Dynamics 365 Business Central et Expensify automatiquement, chaque jour. Les notes de frais se synchronisent en temps réel.',
                accountingMethods: {
                    label: 'Méthode d’exportation',
                    description: 'Choisissez quand exporter les dépenses.',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Comptabilité d’engagement',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Espèces',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Les dépenses hors poche seront exportées une fois approuvées définitivement',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Les dépenses hors poche seront exportées une fois payées',
                    },
                },
                postingMode: {
                    label: 'Mode de validation',
                    description: 'Choisissez si les écritures sont validées automatiquement ou nécessitent d’abord une vérification manuelle.',
                    note: 'Remarque : Expensify valide chaque journal ouvert dans le lot de journal général que vous avez choisi sur la page Expensify Setup de Business Central, et pas seulement ceux qu’il a créés. Utilisez un lot réservé à Expensify.',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: 'Créer et valider',
                            description: 'Valider automatiquement les écritures dans le grand livre lors de l’export',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: 'Créer uniquement',
                            description: 'Valider manuellement les écritures dans Dynamics 365 Business Central après l’export',
                        },
                    },
                },
                autoCreateEntities: 'Créer automatiquement des employés/fournisseurs',
                exportToNextOpenPeriod: 'Exporter vers la prochaine période ouverte',
                exportToNextOpenPeriodDescription:
                    'Lorsqu’une note de frais est datée dans une période clôturée de Dynamics 365 Business Central, elle est exportée vers la période ouverte suivante.',
                syncReimbursedReports: 'Synchroniser les notes de frais remboursées',
                syncReimbursedReportsDescription: 'Lorsqu’une note de frais est payée par ACH, une écriture de journal général sera générée dans ce compte.',
                reimbursementBankAccount: {
                    label: 'Compte bancaire de paiement',
                    description: 'Choisissez d’où payer les factures et nous créerons le paiement dans Dynamics 365 Business Central.',
                },
                syncExpensifyCardSettlements: 'Synchroniser les règlements de Carte Expensify',
                settlementsBankAccount: {
                    label: 'Compte de règlement de la Carte Expensify',
                    description: 'Choisissez votre compte de règlement et nous créerons le paiement dans Dynamics 365 Business Central.',
                },
            },
            accountsDescription: 'Vos comptes Dynamics 365 Business Central seront importés en tant que catégories.',
            dimensionsImportAsTags: 'Toutes les dimensions Dynamics 365 Business Central sont importées en tant que tags',
            customers: 'Clients',
            projects: 'Projets',
            projectsAndCustomersCannotBeEnabled: 'Les projets et les clients ne peuvent pas être activés',
            projectsAndCustomersCannotBeEnabledDescription: 'Les projets et les clients peuvent uniquement être activés si l’option d’exportation est « Facture d’achat ».',
            enableNewCategoriesDescription: 'Les nouveaux comptes Dynamics 365 Business Central seront disponibles en tant que catégories.',
        },
    },
    getAssistancePage: {
        title: 'Obtenir de l’aide',
        subtitle: 'Nous sommes là pour vous ouvrir la voie vers la grandeur !',
        description: 'Choisissez parmi les options d’assistance ci-dessous :',
        chatWithConcierge: 'Discuter avec Concierge',
        scheduleSetupCall: 'Planifier un appel de configuration',
        scheduleACall: 'Planifier un appel',
        questionMarkButtonTooltip: 'Obtenez de l’aide auprès de notre équipe',
        exploreHelpDocs: 'Explorer les documents d’aide',
        registerForWebinar: 'Webinaire',
        onboardingHelp: 'Aide à l’intégration',
    },
    emojiPicker: {
        skinTonePickerLabel: 'Modifier la couleur de peau par défaut',
        headers: {
            frequentlyUsed: 'Fréquemment utilisé',
            smileysAndEmotion: 'Émoticônes et émotions',
            peopleAndBody: 'Personnes et corps',
            animalsAndNature: 'Animaux et nature',
            foodAndDrink: 'Nourriture et boissons',
            travelAndPlaces: 'Voyages et lieux',
            activities: 'Activités',
            objects: 'Objets',
            symbols: 'Symboles',
            flags: 'Drapeaux',
        },
        emojiNotSelected: 'Emoji non sélectionné',
    },
    newRoomPage: {
        newRoom: 'Nouvelle salle',
        groupName: 'Nom du groupe',
        roomName: 'Nom de la salle',
        visibility: 'Visibilité',
        restrictedDescription: 'Les personnes de votre espace de travail peuvent trouver cette salle',
        privateDescription: 'Les personnes invitées dans cette salle peuvent la trouver',
        publicDescription: 'Tout le monde peut trouver cette salle',
        public_announceDescription: 'Tout le monde peut trouver cette salle',
        createRoom: 'Créer un salon',
        roomAlreadyExistsError: 'Une salle portant ce nom existe déjà',
        roomNameReservedError: (reservedName: string) => `${reservedName} est un salon par défaut sur tous les espaces de travail. Veuillez choisir un autre nom.`,
        roomNameInvalidError: 'Les noms de salle peuvent uniquement contenir des lettres minuscules, des chiffres et des tirets',
        pleaseEnterRoomName: 'Veuillez saisir un nom de salle',
        pleaseSelectWorkspace: 'Veuillez sélectionner un espace de travail',
        renamedRoomAction: (oldName: string, newName: string, isExpenseReport: boolean, actorName?: string) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}renommé en « ${newName} » (précédemment « ${oldName} »)` : `${actor}a renommé cette salle en « ${newName} » (auparavant « ${oldName} »)`;
        },
        roomRenamedTo: (newName: string) => `Salon renommé en ${newName}`,
        social: 'réseaux sociaux',
        selectAWorkspace: 'Sélectionner un espace de travail',
        growlMessageOnRenameError: 'Impossible de renommer la salle de l’espace de travail. Veuillez vérifier votre connexion et réessayer.',
        visibilityOptions: {
            restricted: 'Espace de travail',
            private: 'Privé',
            public: 'Public',
            public_announce: 'Annonce publique',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: 'Soumettre et fermer',
        submitAndApprove: 'Soumettre et approuver',
        advanced: 'AVANCÉ',
        dynamicExternal: 'EXTERNE_DYNAMIQUE',
        smartReport: 'SMARTREPORT',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `définir le compte bancaire professionnel par défaut sur « ${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber} »`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `a supprimé le compte bancaire professionnel par défaut « ${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber} »`,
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
            `a modifié le compte bancaire professionnel par défaut en « ${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber} » (auparavant « ${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber} »)`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `a modifié l’adresse de l’entreprise en « ${newAddress} » (auparavant « ${previousAddress} »)` : `définir l’adresse de l’entreprise sur « ${newAddress} »`,
        addApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `a ajouté ${approverName} (${approverEmail}) comme approbateur pour le champ ${field} « ${name} »`,
        deleteApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `a retiré ${approverName} (${approverEmail}) en tant qu'approbateur pour le champ ${field} « ${name} »`,
        updateApprovalRule: (field: string, name: string, newApproverEmail: string, newApproverName: string | undefined, oldApproverEmail: string, oldApproverName: string | undefined) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);
            return `a modifié l’approbateur pour le champ ${field} « ${name} » en ${formatApprover(newApproverName, newApproverEmail)} (auparavant ${formatApprover(oldApproverName, oldApproverEmail)})`;
        },
        addCategory: (categoryName: string) => `a ajouté la catégorie « ${categoryName} »`,
        deleteCategory: (categoryName: string) => `a supprimé la catégorie « ${categoryName} »`,
        updateCategory: (categoryName: string, oldValue: boolean) => `${oldValue ? 'Désactivé' : 'Activé'} la catégorie « ${categoryName} »`,
        updateCategoryPayrollCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `a ajouté le code de paie « ${newValue} » à la catégorie « ${categoryName} »`;
            }
            if (!newValue && oldValue) {
                return `a supprimé le code de paie « ${oldValue} » de la catégorie « ${categoryName} »`;
            }
            return `a modifié le code de paie de la catégorie « ${categoryName} » en « ${newValue} » (auparavant « ${oldValue} »)`;
        },
        updateCategoryGLCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `a ajouté le code de grand livre « ${newValue} » à la catégorie « ${categoryName} »`;
            }
            if (!newValue && oldValue) {
                return `a supprimé le code GL « ${oldValue} » de la catégorie « ${categoryName} »`;
            }
            return `a modifié le code GL de la catégorie « ${categoryName} » en « ${newValue} » (précédemment « ${oldValue} »)`;
        },
        updateAreCommentsRequired: (categoryName: string, oldValue: boolean) => {
            return `a modifié la description de la catégorie « ${categoryName} » en ${!oldValue ? 'obligatoire' : 'non obligatoire'} (auparavant ${!oldValue ? 'non obligatoire' : 'obligatoire'})`;
        },
        updateCategoryMaxExpenseAmount: (categoryName: string, newAmount?: string, oldAmount?: string) => {
            if (newAmount && !oldAmount) {
                return `a ajouté un montant maximal de ${newAmount} à la catégorie « ${categoryName} »`;
            }
            if (oldAmount && !newAmount) {
                return `a supprimé le montant maximal ${oldAmount} de la catégorie « ${categoryName} »`;
            }
            return `a modifié le montant maximal de la catégorie « ${categoryName} » à ${newAmount} (auparavant ${oldAmount})`;
        },
        updateCategoryExpenseLimitType: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `a ajouté un type de limite de ${newValue} à la catégorie « ${categoryName} »`;
            }
            return `a modifié le type de limite de la catégorie « ${categoryName} » en ${newValue} (auparavant ${oldValue})`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `a mis à jour la catégorie « ${categoryName} » en modifiant Reçus en ${newValue}`;
            }
            return `a modifié la catégorie « ${categoryName} » en ${newValue} (précédemment ${oldValue})`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName: string, oldValue: string | undefined, newValue: string) => {
            if (!oldValue) {
                return `a mis à jour la catégorie « ${categoryName} » en changeant Reçus détaillés en ${newValue}`;
            }
            return `a modifié les reçus détaillés de la catégorie « ${categoryName} » en ${newValue} (auparavant ${oldValue})`;
        },
        setCategoryName: (oldName: string, newName: string) => `a renommé la catégorie « ${oldName} » en « ${newName} »`,
        setCategoryVisibility: (members: string, categories: string) => `a configuré ${members} pour ne voir que ${categories}`,
        changedCategoryVisibility: (members: string, categories: string) => `a modifié ${members} pour qu’ils ne voient que ${categories}`,
        clearedCategoryVisibility: (members: string) => `a modifié ${members} pour voir toutes les catégories`,
        quotedCategoryName: (categoryName: string) => `« ${categoryName} »`,
        oneCategory: (categoryName: string) => `la catégorie ${categoryName}`,
        someCategories: (categoryList: string) => `les catégories ${categoryList}`,
        everyone: 'tout le monde',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 catégorie',
            other: `${count} catégories`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 membre',
            other: `${count} membres`,
        }),
        categoryVisibilityCategoriesList: (categoryList: string) => `Catégories : ${categoryList}`,
        categoryVisibilityMembersList: (memberList: string) => `Membres : ${memberList}`,
        categoryVisibilityReasonDeleted: ', car leur seule catégorie a été supprimée. Mettez à jour la visibilité de leur catégorie si nécessaire.',
        categoryVisibilityReasonDisabled: ', car leur seule catégorie a été désactivée. Mettez à jour la visibilité de leurs catégories si nécessaire.',
        updatedDescriptionHint: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!newValue) {
                return `a supprimé l’indication de description « ${oldValue} » de la catégorie « ${categoryName} »`;
            }
            return !oldValue
                ? `a ajouté l’indication de description « ${newValue} » à la catégorie « ${categoryName} »`
                : `a modifié l’aide à la description de la catégorie « ${categoryName} » en « ${newValue} » (auparavant « ${oldValue} »)`;
        },
        updateTagListName: (oldName: string, newName: string) => `a changé le nom de la liste de tags en « ${newName} » (précédemment « ${oldName} »)`,
        addTag: (tagListName: string, tagName?: string) => `a ajouté le tag « ${tagName} » à la liste « ${tagListName} »`,
        updateTagName: (tagListName: string, newName: string, oldName: string) => `a mis à jour la liste de tags « ${tagListName} » en remplaçant le tag « ${oldName} » par « ${newName} »`,
        updateTagEnabled: (tagListName: string, tagName?: string, enabled?: boolean) => `${enabled ? 'activé' : 'Désactivé'} l’étiquette « ${tagName} » sur la liste « ${tagListName} »`,
        deleteTag: (tagListName: string, tagName?: string) => `a supprimé la balise « ${tagName} » de la liste « ${tagListName} »`,
        deleteMultipleTags: (count?: string, tagListName?: string) => `a supprimé les balises « ${count} » de la liste « ${tagListName} »`,
        updateTag: (tagListName: string, newValue: string, tagName: string, updatedField: string, oldValue?: string) => {
            if (oldValue) {
                return `a mis à jour le tag « ${tagName} » dans la liste « ${tagListName} » en modifiant ${updatedField} en « ${newValue} » (auparavant « ${oldValue} »)`;
            }
            return `a mis à jour le tag « ${tagName} » dans la liste « ${tagListName} » en ajoutant un(e) ${updatedField} de « ${newValue} »`;
        },
        updateCustomUnit: (customUnitName: string, newValue: string, oldValue: string, updatedField: string) =>
            `a modifié le ${customUnitName} ${updatedField} en « ${newValue} » (auparavant « ${oldValue} »)`,
        updateCustomUnitTaxEnabled: (newValue: boolean) => `Suivi fiscal ${newValue ? 'activé' : 'Désactivé'} sur les taux de distance`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `a ajouté le taux ${customUnitName} « ${rateName} »`,
        updatedCustomUnitRate: (customUnitName: string, customUnitRateName: string, updatedField: string, newValue: string, oldValue: string) =>
            `a modifié le taux de ${customUnitName} ${updatedField} « ${customUnitRateName} » en « ${newValue} » (auparavant « ${oldValue} »)`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `a modifié le taux de taxe du taux de distance « ${customUnitRateName} » à « ${newTaxRate} » (précédemment « ${oldTaxRate} »)`;
            }
            return `a ajouté le taux de taxe « ${newTaxRate} » au taux de distance « ${customUnitRateName} »`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName: string, newValue: number, oldValue?: number) => {
            if (oldValue !== undefined) {
                return `a modifié la part de taxe récupérable sur le taux de distance « ${customUnitRateName} » à « ${newValue}% » (auparavant « ${oldValue}% »)`;
            }
            return `a ajouté une partie de taxe récupérable de « ${newValue}% » au taux de distance « ${customUnitRateName} »`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `a renommé le taux ${customUnitName} de « ${oldValue} » en « ${newValue} »`,
        updatedCustomUnitRateEnabled: (customUnitName: string, customUnitRateName: string, newValue: boolean) => {
            return `${newValue ? 'Activé' : 'Désactivé'} le taux de ${customUnitName} « ${customUnitRateName} »`;
        },
        deleteCustomUnitRate: (customUnitName: string, rateName: string) => `a supprimé le taux « ${customUnitName} » « ${rateName} »`,
        updateReportFieldDefaultValue: (defaultValue?: string, fieldName?: string) => `définir la valeur par défaut du champ de note de frais « ${fieldName} » sur « ${defaultValue} »`,
        addedReportFieldOption: (fieldName: string, optionName: string) => `a ajouté l’option « ${optionName} » au champ de note de frais « ${fieldName} »`,
        removedReportFieldOption: (fieldName: string, optionName: string) => `a supprimé l’option « ${optionName} » du champ de note de frais « ${fieldName} »`,
        updateReportFieldOptionDisabled: (fieldName: string, optionName: string, optionEnabled: boolean) =>
            `${optionEnabled ? 'Activé' : 'Désactivé'} l’option « ${optionName} » pour le champ de note de frais « ${fieldName} »`,
        updateReportFieldAllOptionsDisabled: (fieldName: string, optionName: string, allEnabled: boolean, toggledOptionsCount?: number) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? 'Activé' : 'Désactivé'} toutes les options pour le champ de note de frais « ${fieldName} »`;
            }
            return `${allEnabled ? 'Activé' : 'Désactivé'} l’option « ${optionName} » pour le champ de note de frais « ${fieldName} », rendant toutes les options ${allEnabled ? 'Activé' : 'Désactivé'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `a supprimé le champ de note de frais ${fieldType} « ${fieldName} »`,
        preventSelfApproval: (oldValue: string, newValue: string) =>
            `mis à jour « Empêcher l’auto-approbation » vers « ${newValue === 'true' ? 'Activé' : 'Désactivé'} » (auparavant « ${oldValue === 'true' ? 'Activé' : 'Désactivé'} »)`,
        updateMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `définir la date mensuelle de soumission des notes de frais sur « ${newValue} »`;
            }
            return `a mis à jour la date de soumission mensuelle de la note de frais sur « ${newValue} » (auparavant « ${oldValue} »)`;
        },
        updateDefaultBillable: (oldValue: string, newValue: string) => `a mis à jour « Refacturer les dépenses aux clients » sur « ${newValue} » (auparavant « ${oldValue} »)`,
        updateDefaultReimbursable: (oldValue: string, newValue: string) => `mis à jour « Dépense en espèces par défaut » en « ${newValue} » (précédemment « ${oldValue} »)`,
        updateDefaultTitleEnforced: (value: boolean) => `a activé « Appliquer les titres de note de frais par défaut » ${value ? 'activé' : 'désactivé'}`,
        changedCustomReportNameFormula: (oldValue: string, newValue: string) => `a modifié la formule du nom de note de frais personnalisée en « ${newValue} » (auparavant « ${oldValue} »)`,
        renamedWorkspaceNameAction: (oldName: string, newName: string) => `a mis à jour le nom de cet espace de travail en « ${newName} » (auparavant « ${oldName} »)`,
        updateWorkspaceDescription: (newDescription: string, oldDescription: string) =>
            !oldDescription
                ? `définir la description de cet espace de travail sur « ${newDescription} »`
                : `a mis à jour la description de cet espace de travail en « ${newDescription} » (auparavant « ${oldDescription} »)`,
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join('et');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} and ${submittersNames.at(-1)}`;
            }
            return {
                one: `vous a retiré du processus d’approbation et du chat de dépenses de ${joinedNames}. Les notes de frais déjà soumises resteront disponibles pour approbation dans votre boîte de réception.`,
                other: `vous a retiré des workflows d’approbation et des discussions de dépenses de ${joinedNames}. Les notes de frais déjà soumises resteront disponibles pour approbation dans votre boîte de réception.`,
            };
        },
        demotedFromWorkspace: (policyName: string, oldRole: string, newRole: string) =>
            `a mis à jour votre rôle dans ${policyName}, passant de ${oldRole} à ${newRole}. Vous avez été retiré de toutes les discussions de dépenses des déclarants, sauf de la vôtre.`,
        updatedWorkspaceCurrencyAction: (oldCurrency: string, newCurrency: string) => `a mis à jour la devise par défaut en ${newCurrency} (auparavant ${oldCurrency})`,
        updatedWorkspaceFrequencyAction: (oldFrequency: string, newFrequency: string) =>
            `a mis à jour la fréquence de création automatique de notes de frais sur « ${newFrequency} » (auparavant « ${oldFrequency} »)`,
        updateApprovalMode: (newValue: string, oldValue?: string) => `a mis à jour le mode d’approbation sur « ${newValue} » (auparavant « ${oldValue} »)`,
        archivedWorkspace: 'a archivé cet espace de travail',
        unarchivedWorkspace: 'a désarchivé cet espace de travail',
        upgradedWorkspace: 'a fait passer cet espace de travail au forfait Control',
        forcedCorporateUpgrade: `Cet espace de travail a été mis à niveau vers l’offre Control. Cliquez <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">ici</a> pour plus d’informations.`,
        downgradedWorkspace: 'a rétrogradé cet espace de travail vers l’offre Collect',
        updatedAuditRate: (oldAuditRate: number, newAuditRate: number) =>
            `a modifié le taux de notes de frais envoyées aléatoirement pour approbation manuelle à ${Math.round(newAuditRate * 100)} % (auparavant ${Math.round(oldAuditRate * 100)} %)`,
        updatedManualApprovalThreshold: (oldLimit: string, newLimit: string) => `a modifié le seuil d’approbation manuelle pour toutes les dépenses à ${newLimit} (auparavant ${oldLimit})`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? 'activé' : 'Désactivé'} catégories`;
                case 'tags':
                    return `${enabled ? 'activé' : 'Désactivé'} tags`;
                case 'workflows':
                    return `Workflows ${enabled ? 'activé' : 'Désactivé'}`;
                case 'distance rates':
                    return `${enabled ? 'activé' : 'Désactivé'} barèmes kilométriques`;
                case 'accounting':
                    return `Comptabilité ${enabled ? 'activé' : 'Désactivé'}`;
                case 'Expensify Cards':
                    return `Cartes Expensify ${enabled ? 'activé' : 'Désactivé'}`;
                case 'travel invoicing':
                    return `${enabled ? 'activé' : 'Désactivé'} Facturation de voyages consolidée`;
                case 'company cards':
                    return `${enabled ? 'activé' : 'Désactivé'} cartes d’entreprise`;
                case 'invoicing':
                    return `Facturation ${enabled ? 'activé' : 'Désactivé'}`;
                case 'per diem':
                    return `${enabled ? 'activé' : 'Désactivé'} par diem`;
                case 'receipt partners':
                    return `Partenaires de reçus ${enabled ? 'activé' : 'Désactivé'}`;
                case 'rules':
                    return `Règles de ${enabled ? 'activé' : 'Désactivé'}`;
                case 'tax tracking':
                    return `Suivi fiscal ${enabled ? 'activé' : 'Désactivé'}`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? 'activé' : 'désactivé'} l’obligation de saisie GPS ou cartographique pour les taux de distance`;
                default:
                    return `${enabled ? 'activé' : 'Désactivé'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `Suivi des participants ${enabled ? 'Activé' : 'Désactivé'}`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? 'Activé' : 'Désactivé'} notes de frais approuvées en paiement automatique`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `définir le seuil d’auto-paiement des notes de frais approuvées sur « ${newLimit} »`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) =>
            `a modifié le seuil de paiement automatique des notes de frais approuvées à « ${newLimit} » (auparavant « ${oldLimit} »)`,
        removedAutoPayApprovedReportsLimit: 'a supprimé le seuil de notes de frais approuvées pour le paiement automatique',
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover ? `a modifié l’approbateur par défaut en ${newApprover} (précédemment ${previousApprover})` : `a modifié l’approbateur par défaut en ${newApprover}`,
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
            let text = `a modifié le workflow d’approbation pour ${members} afin de soumettre les notes de frais à ${approver}`;
            if (wasDefaultApprover && previousApprover) {
                text += `(précédent approbateur par défaut ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(ancien approbateur par défaut)';
            } else if (previousApprover) {
                text += `(anciennement ${previousApprover})`;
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
                ? `a modifié le flux d’approbation pour ${members} afin qu’ils soumettent leurs notes de frais à l’approbateur par défaut ${approver}`
                : `a modifié le flux d’approbation pour ${members} afin qu’ils soumettent leurs notes de frais à l’approbateur par défaut`;
            if (wasDefaultApprover && previousApprover) {
                text += `(précédent approbateur par défaut ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(ancien approbateur par défaut)';
            } else if (previousApprover) {
                text += `(anciennement ${previousApprover})`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `a modifié le circuit d’approbation pour ${approver} afin d’acheminer les notes de frais approuvées vers ${forwardsTo} (auparavant acheminées vers ${previousForwardsTo})`
                : `a modifié le workflow d’approbation pour ${approver} afin de transférer les notes de frais approuvées à ${forwardsTo} (auparavant, seules les notes de frais approuvées définitivement étaient transférées)`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `a modifié le processus d’approbation pour ${approver} afin d’arrêter de transférer les notes de frais approuvées (auparavant transférées à ${previousForwardsTo})`
                : `a modifié le circuit d’approbation pour ${approver} afin d’arrêter de transmettre les notes de frais approuvées`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `a modifié le nom de l’entreprise de facturation en « ${newValue} » (auparavant « ${oldValue} »)` : `définir le nom de l’entreprise de la facture sur « ${newValue} »`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue
                ? `a modifié le site web de l'entreprise de facturation en « ${newValue} » (précédemment « ${oldValue} »)`
                : `définir le site web de l’entreprise de la facture sur « ${newValue} »`,
        changedReimburser: (newReimburser: string, previousReimburser?: string) =>
            previousReimburser ? `a modifié le payeur autorisé en « ${newReimburser} » (auparavant « ${previousReimburser} »)` : `a modifié le payeur autorisé en « ${newReimburser} »`,
        updateReimbursementEnabled: (enabled: boolean) => `Remboursements ${enabled ? 'Activé' : 'Désactivé'}`,
        updateCustomTaxName: (oldName: string, newName: string) => `a modifié le nom de taxe personnalisé en « ${newName} » (auparavant « ${oldName} »)`,
        updateCurrencyDefaultTax: (oldName: string, newName: string) =>
            `a modifié le taux de taxe par défaut de la devise de l'espace de travail en « ${newName} » (auparavant « ${oldName} »)`,
        updateForeignCurrencyDefaultTax: (oldName: string, newName: string) => `a modifié le taux de taxe par défaut en devise étrangère en « ${newName} » (auparavant « ${oldName} »)`,
        addTax: (taxName: string) => `a ajouté la taxe « ${taxName} »`,
        deleteTax: (taxName: string) => `a supprimé la taxe « ${taxName} »`,
        updateTax: (oldValue?: string | boolean | number, taxName?: string, updatedField?: string, newValue?: string | boolean | number) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `a renommé la taxe « ${oldValue} » en « ${newValue} »`;
                }
                case 'code': {
                    return `a modifié le code de taxe pour « ${taxName} » de « ${oldValue} » à « ${newValue} »`;
                }
                case 'rate': {
                    return `a modifié le taux de taxe pour « ${taxName} » de « ${oldValue} » à « ${newValue} »`;
                }
                case 'enabled': {
                    return `${oldValue ? 'Désactivé' : 'Activé'} la taxe « ${taxName} »`;
                }
                default: {
                    return '';
                }
            }
        },
        setReceiptRequiredAmount: (newValue: string) => `définir le montant de reçu obligatoire sur « ${newValue} »`,
        changedReceiptRequiredAmount: (oldValue: string, newValue: string) => `a modifié le montant requis pour le reçu à « ${newValue} » (auparavant « ${oldValue} »)`,
        removedReceiptRequiredAmount: (oldValue: string) => `a supprimé le montant requis pour le reçu (précédemment « ${oldValue} »)`,
        setItemizedReceiptRequiredAmount: (newValue: string) => `définir le montant requis pour le reçu détaillé sur « ${newValue} »`,
        changedItemizedReceiptRequiredAmount: (oldValue: string, newValue: string) => `a modifié le montant requis pour le reçu détaillé à « ${newValue} » (auparavant « ${oldValue} »)`,
        removedItemizedReceiptRequiredAmount: (oldValue: string) => `a supprimé le montant requis pour le reçu détaillé (précédemment « ${oldValue} »)`,
        setMaxExpenseAmount: (newValue: string) => `définir le montant maximal de dépense sur « ${newValue} »`,
        changedMaxExpenseAmount: (oldValue: string, newValue: string) => `montant maximal de dépense modifié en « ${newValue} » (précédemment « ${oldValue} »)`,
        removedMaxExpenseAmount: (oldValue: string) => `montant de dépense maximal supprimé (précédemment « ${oldValue} »)`,
        setMaxExpenseAge: (newValue: string) => `définir l’ancienneté maximale des dépenses à « ${newValue} » jours`,
        changedMaxExpenseAge: (oldValue: string, newValue: string) => `âge maximal de dépense modifié à « ${newValue} » jours (auparavant « ${oldValue} »)`,
        removedMaxExpenseAge: (oldValue: string) => `âge maximal de dépense supprimé (auparavant « ${oldValue} » jours)`,
        updateCategories: (count: number) => `${count} catégories mises à jour`,
        updateTagList: (tagListName: string) => `a mis à jour les tags dans la liste « ${tagListName} »`,
        updateTagListRequired: (tagListsName: string, isRequired: boolean) => `a modifié la liste de tags « ${tagListsName} » en ${isRequired ? 'obligatoire' : 'non obligatoire'}`,
        importTags: 'tags importés depuis une feuille de calcul',
        deletedAllTags: 'a supprimé tous les tags',
        updateCustomUnitDefaultCategory: (customUnitName: string, newValue?: string, oldValue?: string) =>
            `a modifié la catégorie par défaut pour ${customUnitName} en « ${newValue} » ${oldValue ? `(auparavant « ${oldValue} »)` : ''}`,
        importCustomUnitRates: (customUnitName: string) => `taux importés pour l’unité personnalisée « ${customUnitName} »`,
        updateCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, customUnitSubRateName: string, oldValue: string, newValue: string, updatedField: string) =>
            `a modifié le taux « ${customUnitName} », le sous-taux « ${customUnitRateName} », le sous-taux « ${customUnitSubRateName} » ${updatedField} en « ${newValue} » (auparavant « ${oldValue} »)`,
        removedCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, removedSubRateName: string) =>
            `a supprimé le taux « ${customUnitName} », le sous-taux « ${customUnitRateName} », le sous-taux « ${removedSubRateName} »`,
        addBudget: (frequency: string, entityName: string, entityType: string, shared?: string, individual?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `avec un seuil de notification de « ${notificationThreshold}% »` : '';
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `a ajouté ${frequency} budget individuel de « ${individual} » et ${frequency} budget partagé de « ${shared} »${thresholdSuffix} au ${entityType} « ${entityName} »`;
            }
            if (typeof individual !== 'undefined') {
                return `a ajouté un budget individuel ${frequency} de « ${individual} »${thresholdSuffix} à l’${entityType} « ${entityName} »`;
            }
            return `a ajouté un budget partagé ${frequency} de « ${shared} »${thresholdSuffix} à l’${entityType} « ${entityName} »`;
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
                changesList.push(`a modifié la fréquence du budget en « ${newFrequency} » (auparavant « ${oldFrequency} »)`);
            }
            if (sharedChanged) {
                changesList.push(`a modifié le budget total de l'espace de travail en « ${newShared} » (précédemment « ${oldShared} »)`);
            }
            if (individualChanged) {
                changesList.push(`a modifié le budget individuel en « ${newIndividual} » (auparavant « ${oldIndividual} »)`);
            }
            if (thresholdChanged) {
                changesList.push(`a modifié le seuil de notification à « ${newNotificationThreshold}% » (auparavant « ${oldNotificationThreshold}% »)`);
            }
            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `budget mis à jour pour le/la ${entityType} « ${entityName} »`;
            }
            if (changesList.length === 1) {
                if (frequencyChanged) {
                    return `a modifié la fréquence de budget pour le ${entityType} « ${entityName} » en « ${newFrequency} » (auparavant « ${oldFrequency} »)`;
                }
                if (sharedChanged) {
                    return `a modifié le budget total de l’espace de travail pour le ${entityType} « ${entityName} » à « ${newShared} » (auparavant « ${oldShared} »)`;
                }
                if (individualChanged) {
                    return `a modifié le budget individuel pour le/la ${entityType} « ${entityName} » en « ${newIndividual} » (auparavant « ${oldIndividual} »)`;
                }
                return `a modifié le seuil de notification pour le ${entityType} « ${entityName} » à « ${newNotificationThreshold}% » (auparavant « ${oldNotificationThreshold}% »)`;
            }
            return `budget mis à jour pour le/la ${entityType} « ${entityName} » : ${changesList.join('; ')}`;
        },
        deleteBudget: (entityType: string, entityName: string, frequency?: string, individual?: string, shared?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `avec un seuil de notification de « ${notificationThreshold}% »` : '';
            if (shared && individual) {
                return `a supprimé un budget partagé de ${frequency} « ${shared} » et un budget individuel de « ${individual} »${thresholdSuffix} du ${entityType} « ${entityName} »`;
            }
            if (shared) {
                return `a supprimé le budget partagé ${frequency} « ${shared} »${thresholdSuffix} de l’${entityType} « ${entityName} »`;
            }
            if (individual) {
                return `a supprimé le budget individuel ${frequency} de « ${individual} »${thresholdSuffix} de l’${entityType} « ${entityName} »`;
            }
            return `a supprimé le budget de ${entityType} « ${entityName} »`;
        },
        updatedTimeEnabled: (enabled?: boolean) => {
            return `Suivi du temps ${enabled ? 'activé' : 'désactivé'}`;
        },
        updatedTimeRate: (newRate?: string, oldRate?: string) => {
            return `a modifié le taux horaire à « ${newRate} » (auparavant « ${oldRate} »)`;
        },
        addedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `a ajouté « ${prohibitedExpense} » aux dépenses interdites`,
        removedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `a supprimé « ${prohibitedExpense} » des dépenses interdites`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `a ajouté le lieu de bureau « ${name} » (${address})`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `a renommé le lieu de bureau « ${oldName} » en « ${newName} »`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `a modifié l’adresse du bureau « ${name} » en « ${newAddress} » (auparavant « ${oldAddress} »)`,
            setAsPrimary: ({name}: {name: string}) => `définir le lieu de travail « ${name} » comme principal`,
            setCompanyAddressAsPrimary: 'définir l’adresse de l’entreprise comme principale',
            removed: ({name}: {name: string}) => `a supprimé le lieu de bureau « ${name} »`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `a modifié le lieu de travail de ${displayName} en ${officeLocation} (précédemment ${previousOfficeLocation})`,
            quotedName: ({name}: {name: string}) => `« ${name} »`,
            companyAddress: 'l’adresse de l’entreprise',
            primaryOffice: 'le bureau principal',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `définir l’organisation de travail par défaut sur ${arrangement}`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) =>
                `a modifié l’aménagement de travail par défaut en ${arrangement} (auparavant ${previousArrangement})`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) =>
                `modification de l’exclusion des trajets domicile-travail en une distance fixe par demande (auparavant ${previousMethod})`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) =>
                `a modifié l’exclusion des trajets domicile-travail pour calculer à partir du domicile et du bureau (auparavant ${previousMethod})`,
            previousMethod: {disabled: 'ne pas exclure les trajets domicile-travail', fixedDistance: 'distance fixe par demande', homeAndOffice: 'domicile et bureau'},
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `définir l’exclusion de distance fixe à ${formattedDistance} par demande`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `a modifié l'exclusion de distance fixe à ${formattedNewDistance} par demande (auparavant ${formattedOldDistance})`,
            disabled: 'exclure les trajets domicile-travail pour les taux de distance désactivé',
        },
        updatedReimbursementChoice: (newReimbursementChoice: string, oldReimbursementChoice: string) =>
            `a modifié le mode de remboursement en « ${newReimbursementChoice} » (auparavant « ${oldReimbursementChoice} »)`,
        setAutoJoin: ({enabled}: {enabled: boolean}) => `${enabled ? 'activé' : 'désactivé'} pré-approbation des demandes de rejoindre l’espace de travail`,
        updatedDefaultTitle: (newDefaultTitle: string, oldDefaultTitle: string) =>
            `a modifié la formule du nom de note de frais personnalisée en « ${newDefaultTitle} » (précédemment « ${oldDefaultTitle} »)`,
        updatedOwnership: (oldOwnerEmail: string, oldOwnerName: string, policyName: string) => `a pris la responsabilité de ${policyName} à la place de ${oldOwnerName} (${oldOwnerEmail})`,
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
            `Attention ! Cet espace de travail a un budget ${budgetFrequency} de « ${budgetAmount} » pour le/la ${budgetTypeForNotificationMessage} « ${budgetName} ». ${userEmail} est actuellement à ${approvedReimbursedClosedSpend}, ce qui dépasse ${thresholdPercentage}% du budget. Il y a aussi ${awaitingApprovalSpend} en attente d’approbation, et ${unsubmittedSpend} qui n’a pas encore été soumise, pour un total de ${totalSpend}.${summaryLink ? `<a href="${summaryLink}">Voici une note de frais</a> avec toutes ces dépenses pour vos dossiers !` : ''}`,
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
            `Attention ! Cet espace de travail a un budget ${budgetFrequency} de « ${budgetAmount} » pour le/la ${budgetTypeForNotificationMessage} « ${budgetName} ». Vous en êtes actuellement à ${approvedReimbursedClosedSpend}, ce qui dépasse ${thresholdPercentage}% du budget. Il y a aussi ${awaitingApprovalSpend} en attente d’approbation et ${unsubmittedSpend} qui n’a pas encore été soumis, pour un total de ${totalSpend}. ${summaryLink ? `<a href="${summaryLink}">Voici une note de frais</a> avec toutes ces dépenses pour vos dossiers !` : ''}`,
        addedCardFeed: (feedName: string) => `a ajouté le flux de carte « ${feedName} »`,
        removedCardFeed: (feedName: string) => `a supprimé le flux de carte « ${feedName} »`,
        renamedCardFeed: (newName: string, oldName: string) => `a renommé le flux de carte en « ${newName} » (auparavant « ${oldName} »)`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `a assigné ${email} ${feedName ? `« ${feedName} » ` : ''}carte de société se terminant par ${cardLastFour}`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `carte d’entreprise ${feedName ? `« ${feedName} » ` : ''}se terminant par ${cardLastFour} désassignée de ${email}`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) =>
            `Autoriser les porteurs de carte ${enabled ? 'activé' : 'Désactivé'} à supprimer les transactions de carte pour le flux de cartes « ${feedName} »`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `a modifié le jour de fin de période de relevé du flux de carte « ${feedName} »${newValue ? ` à « ${newValue} »` : ''}${previousValue ? ` (précédemment « ${previousValue} »)` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `a modifié le paramètre de remboursement du flux de cartes "${feedName}"${newValue ? ` en "${newValue}"` : ''}${previousValue ? ` (auparavant "${previousValue}")` : ''}`,
        addedReportField: (fieldType: string, fieldName?: string, defaultValue?: string) =>
            `a ajouté le champ de note de frais ${fieldType} « ${fieldName} »${defaultValue ? ` avec la valeur par défaut « ${defaultValue} »` : ''}`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `a modifié la catégorie de dépense par défaut pour « ${mccGroupName} » en « ${newCategory} » (auparavant « ${oldCategory} »)`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `${enabled ? 'activé' : 'désactivé'} l’exigence d’achats par carte d’entreprise`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) => (title ? `a ajouté la règle d’agent « ${title} » : ${prompt}` : `a ajouté une règle d’agent : ${prompt}`),
            updated: ({title, prompt}: {title: string; prompt: string}) =>
                title ? `a mis à jour la règle d’agent « ${title} » en : ${prompt}` : `a mis à jour une règle d’agent en : ${prompt}`,
            deleted: ({title}: {title: string}) => (title ? `a supprimé la règle d’agent « ${title} »` : 'a supprimé une règle d’agent'),
        },
        addedRule: 'a ajouté une règle',
        updatedRule: 'a mis à jour une règle',
        removedRule: 'a supprimé une règle',
        expensifyCardRule: {
            actionVerb: {block: 'bloqué', allow: 'autorisé'},
            amountOperator: {over: 'terminé', under: 'sous'},
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `montants ${operator} ${amount}`,
            theCard: 'la carte',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 carte',
                other: `${count} cartes`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` sur ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `a supprimé la règle de dépense de ${cards}`,
            restrictionVerb: {block: 'bloquer', allow: 'autoriser uniquement'},
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) =>
                    `a modifié la règle de dépense de ${fromAction} à ${toAction} sur ${cards}`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'règle de dépense appliquée à 1 carte supplémentaire',
                    other: `règle de dépense appliquée à ${count} cartes supplémentaires`,
                }),
                phraseVerb: {added: 'ajouté', removed: 'supprimé', changed: 'modifié', set: 'définir', applied: 'appliqué'},
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} commerçant « ${value} »` : `commerçant « ${value} »`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `« ${value} »`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} marchand de « ${oldValue} » à « ${newValue} »` : `commerçant de « ${oldValue} » à « ${newValue} »`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) =>
                    adjective !== '' ? `Catégorie de dépense ${adjective} « ${value} »` : `catégorie de dépense « ${value} »`,
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `« ${value} »`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `Catégorie de dépense ${adjective} de « ${oldValue} » à « ${newValue} »` : `catégorie de dépense de « ${oldValue} » à « ${newValue} »`,
                bodyMaxAmount: 'montant maximal',
                bodyMaxAmountSet: ({value}: {value: string}) => `montant maximum à ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `montant maximal de ${oldValue} à ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'règle de dépense pour 1 carte supplémentaire',
                    other: `règle de dépense pour ${count} cartes supplémentaires`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `règle de dépense provenant de ${cards}`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${content} sur ${cards}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `${content} de ${cards}`,
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `Devise ${adjective} « ${value} »` : `devise « ${value} »`),
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `Devise ${adjective} de « ${oldValue} » à « ${newValue} »` : `devise de « ${oldValue} » à « ${newValue} »`,
                bodyCurrencyRestriction: 'la restriction de devise',
            },
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `devises ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `devises ne figurant pas dans ${currencies}`,
        },
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `a modifié le taux de taxe par défaut de la catégorie « ${categoryName} » en « ${newTax} » (auparavant « ${oldTax} »)`,
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `a ajouté le taux « ${rateName} » de ${rateValue}`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) =>
            `a ajouté le taux « ${rateName} » de ${rateValue}, valable à partir du ${startDate}`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `a ajouté le taux « ${rateName} » de ${rateValue}, valable jusqu’au ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `a ajouté le taux « ${rateName} » de ${rateValue}, valable du ${startDate} au ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `, avec ${taxReclaimableAmount} de taxe récupérable au titre de « ${taxRateName} »`,
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) =>
            `a mis à jour le taux kilométrique « ${rateName} » pour s’appliquer à ${newDateRange} (précédemment ${oldDateRange})`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `à partir du ${date}`,
        customUnitRateDateRangeUntilEnd: (date: string) => `jusqu’au ${date}`,
        customUnitRateDateRangeAllDates: () => `pour toutes les dates`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `aperçu copié depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `devise copiée depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `a copié les membres depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 champ de note de frais copié depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `${count} champs de note de frais copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `paramètres comptables copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) => `a copié les paramètres de reçu partenaire depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `paramètres RH copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 catégorie copiée depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `${count} catégories copiées depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 tag copié depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `${count} tags copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 taux de taxe copié depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `a copié ${count} taux de taxe depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) => `paramètres de suivi du temps copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `workflows copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `règles copiées depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 règle de commerçant copiée depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `a copié ${count} règles de commerçant depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `1 taux de distance copié depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `${count} taux de distance copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `a copié 1 taux de per diem depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `a copié ${count} taux journaliers de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `paramètres de facturation copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `paramètres de déplacement copiés depuis <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
        },
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? 'activé' : 'Désactivé'} la catégorisation automatique des nouvelles dépenses`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? 'activé' : 'Désactivé'} l’exigence de catégorisation des dépenses`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? 'activé' : 'Désactivé'} l’exigence de tag des dépenses`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `mis à jour le paramètre de frais de conversion de devise sur « ${preferenceLabel} »`,
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `a modifié les participants de la catégorie « ${categoryName} » en ${newValue ? 'obligatoire' : 'non obligatoire'} (précédemment ${newValue ? 'non obligatoire' : 'obligatoire'})`;
        },
        updatedAutoHarvesting: (enabled: boolean) => `${enabled ? 'activé' : 'Désactivé'} envois`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `a mis à jour votre nom affiché en ${newName} (auparavant « ${oldName} »). <a href="${editProfileURL}">Modifier dans votre profil</a>`,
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
                ? `a modifié le processus d'approbation pour ${member} afin de transférer les notes de frais supérieures à ${limit} à ${approver}`
                : `définir le workflow d’approbation de ${member} pour transférer les notes de frais supérieures à ${limit} à ${approver}`;
            if (previousApprover && previousLimit) {
                text += ` (anciennement notes de frais transmises de plus de ${previousLimit} à ${previousApprover})`;
            } else if (previousApprover) {
                text += ` (précédemment transmis à ${previousApprover})`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `a modifié le flux d’approbation pour ${member} afin d’arrêter de transférer les notes de frais au-delà de ${previousLimit} (auparavant transférées à ${previousApprover})`
                : `a modifié le flux d'approbation pour ${member} afin d'arrêter de transférer les notes de frais au-delà de ${previousLimit}`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `a modifié le circuit d’approbation pour ${member} afin de transférer les notes de frais supérieures à ${limit} (auparavant ${previousLimit})`,
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `a modifié l’organisation du travail de ${displayName} en ${newArrangement} (auparavant ${oldArrangement})`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `a modifié le mode de travail par défaut en ${newArrangement} (auparavant ${oldArrangement})`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? 'a remplacé le document de politique de dépenses' : 'a ajouté un document de politique de dépenses';
            return overviewURL ? `${message} dans <a href="${overviewURL}">Espace de travail &gt; Aperçu</a>` : message;
        },
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `mis à jour « Empêcher de marquer les notes de frais non remboursables comme payées » en « ${newValue === 'true' ? 'Activé' : 'Désactivé'} » (auparavant « ${oldValue === 'true' ? 'Activé' : 'Désactivé'} »)`,
        addedExpensifyCardFeed: (feedName: string) => `a ajouté le flux Carte Expensify « ${feedName} »`,
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `définir le fuseau horaire de l’espace de travail sur « ${newValue} »`;
            }
            return `a mis à jour le fuseau horaire de l'espace de travail sur « ${newValue} » (auparavant « ${oldValue} »)`;
        },
    },
    roomMembersPage: {
        memberNotFound: 'Membre introuvable.',
        useInviteButton: 'Pour inviter un nouveau membre dans la discussion, veuillez utiliser le bouton d’invitation ci-dessus.',
        notAuthorized: `Vous n’avez pas accès à cette page. Si vous essayez de rejoindre cette salle, demandez simplement à un membre de la salle de vous ajouter. Autre chose ? Contactez ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `Il semble que ce salon ait été archivé. Pour toute question, contactez ${CONST.EMAIL.CONCIERGE}.`,
        removeMembersPrompt: ({memberName}: {memberName: string}) => ({
            one: `Voulez-vous vraiment supprimer ${memberName} de la salle ?`,
            other: 'Voulez-vous vraiment supprimer les membres sélectionnés de la salle ?',
        }),
        error: {
            genericAdd: 'Un problème est survenu lors de l’ajout de ce membre de la salle',
        },
    },
    newTaskPage: {
        assignTask: 'Assigner la tâche',
        assignMe: 'M’assigner',
        confirmTask: 'Confirmer la tâche',
        confirmError: 'Veuillez saisir un titre et sélectionner une destination de partage',
        descriptionOptional: 'Description (facultatif)',
        pleaseEnterTaskName: 'Veuillez saisir un titre',
        pleaseEnterTaskDestination: 'Veuillez sélectionner où vous souhaitez partager cette tâche',
    },
    task: {
        task: 'Tâche',
        title: 'Titre',
        description: 'Description',
        assignee: 'Attribué',
        completed: 'Terminé',
        action: 'Terminé',
        messages: {
            created: (title: string) => `tâche pour ${title}`,
            completed: 'marqué comme terminé',
            canceled: 'tâche supprimée',
            reopened: 'marqué comme incomplet',
            error: 'Vous n’avez pas l’autorisation d’effectuer l’action demandée',
        },
        markAsComplete: 'Marquer comme terminé',
        markAsIncomplete: 'Marquer comme incomplet',
        assigneeError: 'Une erreur s’est produite lors de l’assignation de cette tâche. Veuillez essayer un autre assigné.',
        genericCreateTaskFailureMessage: 'Une erreur s’est produite lors de la création de cette tâche. Veuillez réessayer plus tard.',
        deleteTask: 'Supprimer la tâche',
        deleteConfirmation: 'Voulez-vous vraiment supprimer cette tâche ?',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `Ticket d’assistance, ${date} : ${customer} et ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `Bonjour, je suis ${supportRep} et je travaillerai avec vous jusqu’à ce que ce soit entièrement résolu. Si vous avez déjà partagé des informations avec nous, je les examinerai avant de vous répondre afin que vous n’ayez pas à vous répéter. S’il s’agit d’un nouveau problème, indiquez-moi ce dont vous avez besoin.`,
        checkboxTooltip: 'Votre représentant du support vérifiera cela une fois que ce sera résolu.',
        genericCreateSupportTicketFailureMessage: 'Nous n’avons pas pu créer ce ticket d’assistance. Veuillez ignorer cette erreur et réessayer.',
        noSupportRepAvailable: 'Aucun représentant de l’assistance n’est disponible pour le moment. Vous pouvez toujours envoyer un message à Concierge pour obtenir de l’aide.',
        fallbackTitle: 'Ticket d’assistance',
        resolved: 'Ce ticket d’assistance est résolu.',
        surveyPrompt: 'Comment s’est passée votre expérience avec l’assistance ?',
        great: 'Excellente',
        poor: 'Mauvaise',
        reopenTicket: 'Rouvrir le ticket',
    },
    statementPage: {
        title: (year: number | string, monthName: string) => `Relevé de ${monthName} ${year}`,
    },
    keyboardShortcutsPage: {
        title: 'Raccourcis clavier',
        subtitle: 'Gagnez du temps grâce à ces raccourcis clavier pratiques :',
        shortcuts: {
            openShortcutDialog: 'Ouvre la fenêtre des raccourcis clavier',
            markAllMessagesAsRead: 'Marquer tous les messages comme lus',
            escape: 'Quitter les boîtes de dialogue',
            search: 'Ouvrir la boîte de dialogue de recherche',
            newChat: 'Nouvel écran de discussion',
            copy: 'Copier le commentaire',
            openDebug: 'Ouvrir la boîte de dialogue des préférences de test',
            expenseReportSearch: 'Rechercher des notes de frais',
            goToWorkspace: "Aller à l'espace de travail de la note de frais actuelle",
        },
    },
    guides: {
        screenShare: 'Partager l’écran',
        screenShareRequest: 'Expensify vous invite à un partage d’écran',
    },
    search: {
        resultsAreLimited: 'Les résultats de recherche sont limités.',
        viewResults: 'Afficher les résultats',
        applyFilters: 'Appliquer des filtres',
        appliedFilters: 'Filtres appliqués',
        resetFilters: 'Réinitialiser les filtres',
        searchResults: {
            tooManyKeywords: `Votre recherche contient trop de mots-clés. Utilisez ${CONST.SEARCH.MAX_KEYWORD_TOKENS} mots-clés ou moins et réessayez.`,
            unsupportedGrouping: 'Cette recherche ne prend en charge ni le regroupement ni les vues graphiques. Supprimez le regroupement et utilisez la vue tableau.',
            invalidReportID: 'Saisissez un identifiant de rapport valide. Pour trouver les dépenses non déclarées, utilisez status:unreported.',
            unsupportedFilter: 'Le filtre "is:" ne peut pas être utilisé pour cette recherche. Pour trouver les dépenses non déclarées, utilisez status:unreported.',
            emptyResults: {
                title: 'Rien à afficher',
                subtitle: `Essayez de modifier vos critères de recherche ou de créer quelque chose avec le bouton +.`,
            },
            emptyExpenseResults: {
                title: 'Aucune dépense pour le moment',
                subtitle: 'Créez une dépense ou faites un essai d’Expensify pour en savoir plus.',
                subtitleWithOnlyCreateButton: 'Utilisez le bouton vert ci-dessous pour créer une dépense.',
            },
            emptyReportResults: {
                title: 'Aucune note de frais pour le moment',
                subtitle: 'Créez une note de frais ou faites un essai d’Expensify pour en savoir plus.',
                subtitleWithOnlyCreateButton: 'Utilisez le bouton vert ci-dessous pour créer une note de frais.',
            },
            emptyInvoiceResults: {
                title: 'Aucune facture pour le moment',
                subtitle: 'Envoyez une facture ou faites un essai d’Expensify pour en savoir plus.',
                subtitleWithOnlyCreateButton: 'Utilisez le bouton vert ci-dessous pour envoyer une facture.',
                subtitleCannotSend: "Vous avez besoin d'un espace de travail avec Invoices activé pour envoyer des factures.",
                subtitleCannotSendWithTestDrive: "Vous avez besoin d'un espace de travail avec Invoices activé pour envoyer des factures. Faites un essai d'Expensify pour en savoir plus.",
            },
            emptyTripResults: {title: 'Aucun voyage pour le moment', subtitle: 'Commencez en réservant votre premier voyage ci-dessous.', buttonText: 'Réserver un voyage'},
            emptySubmitResults: {
                title: 'Aucune dépense à soumettre',
                subtitle: 'Tout est bon. Faites un tour d’honneur !',
                buttonText: 'Créer une note de frais',
            },
            emptyApproveResults: {
                title: 'Aucune dépense à approuver',
                subtitle: 'Zéro dépense. Détente maximale. Bien joué !',
            },
            emptyPayResults: {
                title: 'Aucune dépense à payer',
                subtitle: 'Félicitations ! Vous avez franchi la ligne d’arrivée.',
            },
            emptyExportResults: {
                title: 'Aucune dépense à exporter',
                subtitle: 'Il est temps de se détendre, beau travail.',
            },
            emptyStatementsResults: {
                title: 'Aucune dépense à afficher',
                subtitle: 'Aucun résultat. Veuillez essayer de modifier vos filtres.',
            },
            emptyViolationSnapshotResults: {
                subtitle: (formattedDate: string) => `Les violations ne sont suivies qu’à partir du ${formattedDate}. Essayez d’ajuster vos filtres de date.`,
            },
            emptyUnapprovedResults: {
                title: 'Aucune dépense à approuver',
                subtitle: 'Zéro dépense. Détente maximale. Bien joué !',
            },
            staleResults: {title: 'Actualisation requise', subtitle: 'Cette page n’est plus à jour, actualisez-la pour voir les dernières informations', buttonText: 'Actualiser'},
        },
        columns: 'Colonnes',
        editColumns: 'Modifier les colonnes',
        resetColumns: 'Réinitialiser les colonnes',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `Options de la colonne ${columnName}`,
            sortAscending: 'Trier par ordre croissant',
            sortDescending: 'Trier par ordre décroissant',
            pinLeft: 'Épingler à gauche',
            pinRight: 'Épingler à droite',
            unpin: 'Désépingler',
            hideColumn: 'Masquer la colonne',
            resetColumnSizes: 'Réinitialiser la largeur des colonnes',
        },
        groupColumns: 'Regrouper les colonnes',
        expenseColumns: 'Colonnes de dépenses',
        saveView: 'Enregistrer la vue',
        deleteSavedSearch: 'Supprimer la recherche enregistrée',
        deleteSavedSearchConfirm: 'Voulez-vous vraiment supprimer cette recherche ?',
        searchName: 'Rechercher un nom',
        savedSearchesMenuItemTitle: 'Enregistré',
        mySavedSearch: 'Mes dépenses',
        urlCopied: 'URL copiée',
        groupedExpenses: 'dépenses groupées',
        bulkActions: {
            editMultiple: 'Modifier plusieurs',
            editMultipleTitle: 'Modifier plusieurs dépenses',
            editFinalizedExpensesTitle: 'Modifier des dépenses finalisées ?',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `1 des ${total} dépenses que vous avez sélectionnées figure sur une note de frais approuvée ou payée. Vous êtes sur le point de modifier une dépense finalisée. Êtes-vous sûr ?`,
                other: `${count} des ${total} dépenses que vous avez sélectionnées figurent sur des notes de frais approuvées ou payées. Vous êtes sur le point de modifier des dépenses finalisées. Êtes-vous sûr ?`,
            }),
            editMultipleDescription: 'Les modifications seront définies pour toutes les dépenses sélectionnées et remplaceront toutes les valeurs définies précédemment.',
            approve: 'Approuver',
            pay: 'Payer',
            delete: 'Supprimer',
            hold: 'En attente',
            unhold: 'Supprimer la mise en attente',
            reject: 'Rejeter',
            duplicateExpense: () => ({
                one: 'Dupliquer la dépense',
                other: 'Dupliquer les dépenses',
            }),
            noOptionsAvailable: 'Aucune option n’est disponible pour le groupe de dépenses sélectionné.',
            undelete: 'Restaurer',
            duplicateReport: () => ({
                one: 'Dupliquer la note de frais',
                other: 'Dupliquer les notes de frais',
            }),
        },
        expensifyCardStatementPDF: {
            title: 'Télécharger le relevé',
            oneFeedAtATime: 'Veuillez sélectionner les règlements d’un seul flux Expensify Card à la fois.',
        },
        filtersHeader: 'Filtres',
        filters: {
            requiredWithViolationFilter: 'Requis avec le filtre de violations',
            notAvailableWithViolationFilter: 'Indisponible avec le filtre de violations',
            date: {
                before: (date?: string) => `Avant ${date ?? ''}`,
                after: (date?: string) => `Après ${date ?? ''}`,
                on: (date?: string) => `Le ${date ?? ''}`,
                customDate: 'Date personnalisée',
                customRange: 'Intervalle personnalisé',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: 'Jamais',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: 'Mois dernier',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: 'Ce mois-ci',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: 'Cette année',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: '12 derniers mois',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: 'Cette semaine',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: 'Semaine dernière',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: 'Ce trimestre',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: 'Trimestre dernier',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: 'Cette année',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: 'Année dernière',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: '30 derniers jours',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: '90 derniers jours',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: '6 derniers mois',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: 'Dernier relevé',
                },
                customDay: 'Jour personnalisé',
            },
            describeSearch: {
                title: 'Décrivez votre recherche',
                description: 'Décrivez en anglais simple les dépenses que vous souhaitez voir et nous appliquerons automatiquement les bons filtres.',
                inputLabel: 'Décrivez votre recherche',
                buttonText: 'Appliquer',
            },
            status: 'Statut',
            keyword: 'Mot-clé',
            keywords: 'Mots-clés',
            limit: 'Limite',
            limitDescription: 'Définissez une limite pour les résultats de votre recherche.',
            currency: 'Devise',
            completed: 'Terminé',
            amount: {
                lessThan: (amount?: string) => `Inférieur à ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `Inférieur ou égal à ${amount ?? ''}`,
                greaterThan: (amount?: string) => `Supérieur à ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `Supérieur ou égal à ${amount ?? ''}`,
                between: (greaterThan?: string, lessThan?: string) => {
                    if (greaterThan && lessThan) {
                        return `Entre ${greaterThan} et ${lessThan}`;
                    }
                    return 'Entre';
                },
                equalTo: (amount?: string) => `Égal à ${amount ?? ''}`,
            },
            card: {
                expensify: 'Expensify',
                individualCards: 'Cartes individuelles',
                closedCards: 'Cartes clôturées',
                cardFeeds: 'Flux de cartes',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}: {cardFeedBankName: string; cardFeedLabel?: string}) =>
                    `Tous les ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}: {cardFeedLabel?: string}) => `Toutes les cartes CSV importées${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                travelBilling: 'Facturation de voyages consolidée',
            },
            bankAccount: {banks: 'Comptes bancaires', closedBankAccounts: 'Comptes bancaires fermés'},
            workspace: {active: 'Actif', archived: 'Archivé', selectAll: 'Tout sélectionner'},
            reportField: (name: string, value: string) => `${name} est ${value}`,
            current: 'Actuel',
            past: 'Passé',
            submitted: 'Soumis',
            approved: 'Approuvé',
            anyApproval: 'Toute approbation',
            firstApprover: 'Premier approbateur',
            firstApproved: 'Approuvé en premier',
            paidBy: 'Payé par',
            paid: 'Payé',
            exported: 'Exporté',
            posted: 'Publié',
            withdrawn: 'Retiré',
            billable: 'Facturable',
            rejected: 'Rejeté',
            held: 'En attente',
            reimbursable: 'Remboursable',
            purchaseCurrency: 'Devise d’achat',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: 'Croissant',
                [CONST.SEARCH.SORT_ORDER.DESC]: 'Descendant',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: 'De',
                [CONST.SEARCH.GROUP_BY.CARD]: 'Carte',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'ID de retrait',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Catégorie',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Commerçant',
                [CONST.SEARCH.GROUP_BY.TAG]: 'Tag',
                [CONST.SEARCH.GROUP_BY.DAY]: 'Jour',
                [CONST.SEARCH.GROUP_BY.MONTH]: 'Mois',
                [CONST.SEARCH.GROUP_BY.WEEK]: 'Semaine',
                [CONST.SEARCH.GROUP_BY.YEAR]: 'Année',
                [CONST.SEARCH.GROUP_BY.QUARTER]: 'Trimestre',
                [CONST.SEARCH.GROUP_BY.APPROVER]: 'Approbateur',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Infraction',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Payé par',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Étape du workflow',
            },
            feed: 'Fil',
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Carte Expensify',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: 'Remboursement',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: 'Facturation de voyages consolidée',
            },
            is: 'Est',
            has: {submittedViolation: 'Infraction soumise', approvedViolation: 'Violation approuvée'},
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: 'Soumettre',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: 'Approuver',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: 'Payer',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: 'Exporter',
            },
            filterType: {label: 'Type de filtre', has: {positive: 'a', negative: 'n’a pas'}, is: {positive: 'est', negative: 'n’est pas'}},
            merchant: {
                matchType: 'Type de correspondance',
                contains: (merchant?: string) => (merchant ? `Contient "${merchant}"` : 'Contient'),
                equalTo: (merchant?: string) => (merchant ? `Égal à "${merchant}"` : 'Égal à'),
            },
            created: 'Créé',
            createdDate: 'Date de création',
            transactionStatus: {
                label: 'Statut de la transaction',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: 'En attente',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: 'Publié',
                hint: 'S’applique uniquement aux transactions par carte.',
            },
            searchFilters: 'Filtres de recherche',
            noFiltersSelected: 'Aucun filtre sélectionné',
            anySubmission: 'Toute soumission',
        },
        display: {
            label: 'Affichage',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `Affichage (${count})` : 'Affichage'),
            sortBy: 'Trier par',
            sortOrder: 'Ordre de tri',
            groupBy: 'Regrouper par',
            limitResults: 'Limiter les résultats',
        },
        has: 'A A',
        view: {
            label: 'Afficher',
            table: 'Table',
            bar: 'Bar',
            line: 'Ligne',
            pie: 'Tarte',
        },
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: 'De',
            [CONST.SEARCH.GROUP_BY.CARD]: 'Cartes',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Exports',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Catégories',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Commerçants',
            [CONST.SEARCH.GROUP_BY.TAG]: 'Tags',
            [CONST.SEARCH.GROUP_BY.DAY]: 'Jours',
            [CONST.SEARCH.GROUP_BY.MONTH]: 'Mois',
            [CONST.SEARCH.GROUP_BY.WEEK]: 'Semaines',
            [CONST.SEARCH.GROUP_BY.YEAR]: 'Années',
            [CONST.SEARCH.GROUP_BY.QUARTER]: 'Trimestres',
            [CONST.SEARCH.GROUP_BY.APPROVER]: 'Approbateurs',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Infractions',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Payeurs',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Étapes du workflow',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'Soumis',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'Approuvé',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'Payé',
        },
        moneyRequestReport: {emptyStateTitle: 'Aucune dépense pour l’instant', accessPlaceHolder: 'Ouvrir pour plus de détails'},
        noCategory: 'Aucune catégorie',
        noMerchant: 'Aucun commerçant',
        noTag: 'Aucun tag',
        noVendor: 'Aucun fournisseur',
        expenseType: 'Type de dépense',
        receiptType: 'Type de reçu',
        violation: 'Infraction',
        receiptTypeValues: {
            ereceipt: 'eReçu',
            itemized: 'Détaillé',
            hotel: 'Hôtel',
        },
        withdrawalType: 'Type de retrait',
        recentSearches: 'Recherches récentes',
        recentChats: 'Discussions récentes',
        serverResults: 'Résultats de recherche',
        searchIn: 'Rechercher dans',
        askConcierge: (message: string) => `Demander à Concierge « ${message} »`,
        goTo: ({destination}: {destination: string}) => `Aller à ${destination}`,
        searchPlaceholder: 'Rechercher quelque chose...',
        suggestions: 'Suggestions',
        suggestionsAvailable: (
            {
                count,
            }: {
                count: number;
            },
            query = '',
        ) => ({
            one: `Suggestions disponibles${query ? ` pour ${query}` : ''}. ${count} résultat.`,
            other: (resultCount: number) => `Suggestions disponibles${query ? ` pour ${query}` : ''}. ${resultCount} résultats.`,
        }),
        exportSearchResults: {
            title: 'Créer l’export',
            description: 'Ouah, ça fait beaucoup d’éléments ! Nous allons les regrouper et Concierge vous enverra un fichier sous peu.',
        },
        exportedTo: 'Exporté vers',
        exportIntegrationAccessibilityLabel: (name: string) => `${name}, intégration`,
        exportTemplateAccessibilityLabel: (name: string) => `${name}, modèle d’export csv`,
        exportAll: {
            selectAllMatchingItems: 'Sélectionnez tous les éléments correspondants',
            allMatchingItemsSelected: 'Tous les éléments correspondants sont sélectionnés',
            selectAllOnThisPage: 'Tout sélectionner sur cette page',
        },
        errors: {
            pleaseSelectDatesForBothFromAndTo: 'Veuillez sélectionner des dates pour De et À',
        },
        spendOverTime: 'Dépenses dans le temps',
        trip: {
            tripName: 'Nom du voyage',
            traveler: 'Voyageur',
            status: {
                upcoming: 'À venir',
                done: 'Terminé',
                canceled: 'Annulé',
                outstanding: 'En souffrance',
                rejected: 'Rejeté',
            },
        },
        tabs: {
            expenseReports: 'Notes de frais',
            reports: 'Notes de frais',
            myReports: 'Mes rapports',
            expenses: 'Dépenses',
            submit: 'Brouillons',
            approve: 'Nécessite une approbation',
            pay: 'Prêt à payer',
            accounting: 'Comptabilité',
            export: 'En attente d’exportation',
            unapprovedCash: 'Provisions de trésorerie',
            unapprovedCard: 'Provisions sur cartes',
            statements: 'Relevés de carte',
            reconciliation: 'Rapprochement bancaire',
            insights: 'Analyses',
            topSpenders: 'Plus gros dépensiers',
            topCategories: 'Catégories principales',
            topTags: 'Tags principaux',
            topMerchants: 'Meilleurs commerçants',
            violationsBySubmitter: 'Infractions par déclarant',
            travel: 'Voyage',
            trips: 'Voyages',
        },
        mergeReports: {
            title: 'Fusionner des notes de frais',
            description: 'Sélectionnez la note de frais à conserver. Toutes les dépenses y seront déplacées et les autres notes de frais seront supprimées.',
            exportedWarning:
                'Une ou plusieurs notes de frais sélectionnées ont déjà été exportées vers une intégration comptable. Les fusionner peut entraîner des doublons si elles sont exportées de nouveau.',
            reportFieldsMismatch:
                '<strong>Ces notes de frais ont des valeurs de champ de note de frais différentes.</strong> Pour les fusionner, faites d’abord correspondre les champs de note de frais sur chaque note de frais.',
            listPage: {noEligibleReportsFound: 'Aucune note de frais éligible trouvée', noEligibleReportsFoundSubtitle: 'Vous n’avez aucune note de frais pouvant être fusionnée.'},
        },
        periodSoFar: ({period}: {period: string}) => `${period} jusqu’à présent`,
        weekOf: ({date}: {date: string}) => `Semaine du ${date}`,
        saveEdits: {
            title: 'Enregistrer les modifications',
            prompt: ({name}: {name: string}) => `Mettre à jour les modifications de « ${name} » ou en créer une nouvelle ?`,
            createNew: 'Créer nouveau',
            updateExisting: 'Mettre à jour l’existant',
        },
        chartValueUnavailable: 'Indisponible',
    },
    genericErrorPage: {
        title: 'Oups, quelque chose s’est mal passé !',
        body: {
            helpTextMobile: 'Veuillez fermer puis rouvrir l’application, ou passer à',
            helpTextWeb: 'web.',
            helpTextConcierge: 'Si le problème persiste, contactez',
        },
        refresh: 'Actualiser',
    },
    fileDownload: {
        success: {
            title: 'Téléchargement effectué !',
            message: 'Pièce jointe téléchargée avec succès !',
            qrMessage:
                'Vérifiez vos dossiers de photos ou de téléchargements pour une copie de votre code QR. Astuce : ajoutez-le à une présentation pour que votre audience puisse le scanner et se connecter directement avec vous.',
        },
        generalError: {
            title: 'Erreur de pièce jointe',
            message: 'La pièce jointe ne peut pas être téléchargée',
        },
        permissionError: {
            title: 'Accès au stockage',
            message: 'Expensify ne peut pas enregistrer les pièces jointes sans accès au stockage. Touchez Paramètres pour mettre à jour les autorisations.',
        },
    },
    settlement: {
        status: {pending: 'En attente', cleared: 'Compensé', failed: 'Échec', never: 'Jamais', cashBack: 'Cashback'},
        failedError: ({link}: {link: string}) => `Nous réessaierons ce règlement lorsque vous <a href="${link}">déverrouillerez votre compte</a>.`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • ID de retrait : ${withdrawalID}`,
    },
    paidStatus: {markedAsPaid: 'Marqué comme payé', withdrawing: 'Retrait en cours', confirmed: 'Confirmé'},
    reportLayout: {
        switchToTableView: 'Passer à la vue tableau',
        switchToExpenseView: 'Passer à la vue dépense',
        reportLayout: 'Mise en page de la note de frais',
        groupByLabel: 'Regrouper par :',
        selectGroupByOption: 'Sélectionnez comment regrouper les dépenses de la note de frais',
        uncategorized: 'Non catégorisé',
        noTag: 'Aucun tag',
        selectGroup: ({groupName}: {groupName: string}) => `Sélectionner toutes les dépenses dans ${groupName}`,
        groupBy: {
            category: 'Catégorie',
            tag: 'Tag',
        },
    },
    report: {
        newReport: {
            createExpense: 'Créer une dépense',
            createReport: 'Créer une note de frais',
            chooseWorkspace: 'Choisissez un espace de travail pour cette note de frais.',
            emptyReportConfirmationTitle: 'Vous avez déjà une note de frais vide',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) =>
                `Voulez-vous vraiment créer une autre note de frais dans ${workspaceName} ? Vous pouvez accéder à vos notes de frais vides dans`,
            emptyReportConfirmationDontShowAgain: 'Ne plus m’afficher ceci',
            genericWorkspaceName: 'cet espace de travail',
        },
        genericCreateReportFailureMessage: 'Erreur inattendue lors de la création de cette discussion. Veuillez réessayer plus tard.',
        genericAddCommentFailureMessage: 'Erreur inattendue lors de la publication du commentaire. Veuillez réessayer plus tard.',
        genericUpdateReportFieldFailureMessage: 'Erreur inattendue lors de la mise à jour du champ. Veuillez réessayer plus tard.',
        genericUpdateReportNameEditFailureMessage: 'Erreur inattendue lors du renommage de la note de frais. Veuillez réessayer plus tard.',
        noActivityYet: 'Aucune activité pour le moment',
        collapsedSystemMessages: () => ({
            one: 'afficher 1 mise à jour',
            other: (count: number) => `afficher ${count} mises à jour`,
        }),
        connectionSettings: 'Paramètres de connexion',
        actions: {
            type: {
                changeField: (oldValue: string | undefined, newValue: string, fieldName: string) => `a modifié ${fieldName} en « ${newValue} » (auparavant « ${oldValue} »)`,
                changeFieldEmpty: (newValue: string, fieldName: string) => `définir ${fieldName} sur « ${newValue} »`,
                changeFieldRemoved: (oldValue: string, fieldName: string) => `a supprimé ${fieldName} (auparavant « ${oldValue} »)`,
                changeFieldCleared: (fieldName: string) => `a supprimé ${fieldName}`,
                changeReportPolicy: (toPolicyName: string, fromPolicyName?: string) => {
                    if (!toPolicyName) {
                        return `a modifié l’espace de travail${fromPolicyName ? `(précédemment ${fromPolicyName})` : ''}`;
                    }
                    return `a changé l’espace de travail pour ${toPolicyName}${fromPolicyName ? `(précédemment ${fromPolicyName})` : ''}`;
                },
                changeType: (oldType: string, newType: string) => `a modifié le type de ${oldType} à ${newType}`,
                exportedToCSV: `exporté en CSV`,
                exportedToIntegration: {
                    automatic: (label: string) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `exporté vers ${translatedLabel}`;
                    },
                    automaticActionOne: (label: string) => `exporté vers ${label} via`,
                    automaticActionTwo: 'paramètres comptables',
                    manual: (label: string) => `a marqué cette note de frais comme exportée manuellement vers ${label}.`,
                    automaticActionThree: 'et a créé avec succès un enregistrement pour',
                    reimburseableLink: 'dépenses personnelles',
                    nonReimbursableLink: 'Dépenses de carte d’entreprise',
                    pending: (label: string) => `a commencé à exporter cette note de frais vers ${label}...`,
                    travelCardLink: 'dépenses par carte de voyage',
                },
                integrationsMessage: (errorMessage: string, label: string, linkText?: string, linkURL?: string) =>
                    `échec de l’exportation de cette note de frais vers ${label} (« ${errorMessage}${linkText ? `<a href="${linkURL}">${linkText}</a>` : ''} »)`,
                managerAttachReceipt: `a ajouté un reçu`,
                managerDetachReceipt: `a supprimé un reçu`,
                markedReimbursed: (amount: string, currency: string) => `payé ${amount} ${currency} ailleurs`,
                markedReimbursedFromIntegration: (amount: string, currency: string) => `a payé ${currency}${amount} via intégration`,
                outdatedBankAccount: `n’a pas pu traiter le paiement en raison d’un problème avec le compte bancaire du payeur`,
                reimbursementACHBounceDefault: `impossible de traiter le paiement en raison d’un numéro de routage/de compte incorrect ou d’un compte clôturé`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `impossible de traiter le paiement : ${returnReason}`,
                reimbursementACHCancelled: `a annulé le paiement`,
                reimbursementAccountChanged: `impossible de traiter le paiement, car le payeur a changé de compte bancaire`,
                reimbursementDelayed: `Le paiement a été traité, mais il est retardé de 1 à 2 jours ouvrés supplémentaires.`,
                selectedForRandomAudit: `sélectionné aléatoirement pour examen`,
                selectedForRandomAuditMarkdown: `[sélectionné aléatoirement](https://help.expensify.com/articles/expensify-classic/reports/Set-a-random-report-audit-schedule) pour examen`,
                share: (to: string) => `a invité le membre ${to}`,
                unshare: (to: string) => `a retiré le membre ${to}`,
                stripePaid: (amount: string, currency: string) => `payé ${amount} ${currency}`,
                takeControl: `a pris le contrôle`,
                integrationSyncFailed: (label: string, errorMessage: string, workspaceAccountingLink?: string) =>
                    `un problème est survenu lors de la synchronisation avec ${label}${errorMessage ? ` ("${errorMessage}")` : ''}. Veuillez corriger le problème dans les <a href="${workspaceAccountingLink}">paramètres de l’espace de travail</a>.`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `(Répété ${count} fois.)`,
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `La connexion ${feedName} est interrompue. Pour rétablir l’importation des cartes, <a href='${workspaceCompanyCardRoute}'>connectez-vous à votre banque</a>.`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `La connexion ${feedName} est interrompue depuis 30 jours. <a href='${workspaceCompanyCardRoute}'>Connectez-vous à votre banque</a> pour la corriger ou <a href='${workspaceCompanyCardSettingsRoute}'>supprimez la connexion</a> si elle n’est plus utilisée. Vous ne perdrez aucune dépense soumise si vous la supprimez.`,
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
                    let warningTime = 'bientôt';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = 'dans un mois';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = 'dans deux semaines';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = 'dans une semaine';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute
                        ? `<a href='${workspaceCompanyCardRoute}'>Reconnectez la carte avant l'expiration du consentement</a>.`
                        : "Reconnectez la carte avant l'expiration du consentement.";
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>, la connexion de votre carte ` : 'La connexion de votre carte ';
                    return `${intro}<strong>${feedName}</strong> devra renouveler son consentement ${warningTime}. Les transactions sont encore synchronisées, mais elles pourraient ne plus être importées si le consentement n'est pas renouvelé. ${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `la connexion Plaid à votre compte bancaire professionnel est rompue. Veuillez <a href='${walletRoute}'>reconnecter votre compte bancaire ${maskedAccountNumber}</a> afin de pouvoir continuer à utiliser vos Cartes Expensify.`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR ? 'un' : 'a';
                    return didJoinPolicy ? `${email} a rejoint via le lien d’invitation de l’espace de travail` : `a ajouté ${email} en tant que ${article} ${translatedRole}`;
                },
                updateRole: (email: string, currentRole: string, newRole: string) => `a mis à jour le rôle de ${email} en ${newRole} (précédemment ${currentRole})`,
                updatedCustomField1: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `a supprimé le champ personnalisé 1 de ${email} (précédemment « ${previousValue} »)`;
                    }
                    return !previousValue
                        ? `a ajouté « ${newValue} » au champ personnalisé 1 de ${email}`
                        : `a modifié le champ personnalisé 1 de ${email} en « ${newValue} » (auparavant « ${previousValue} »)`;
                },
                updatedCustomField2: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `a supprimé le champ personnalisé 2 de ${email} (auparavant « ${previousValue} »)`;
                    }
                    return !previousValue
                        ? `a ajouté « ${newValue} » au champ personnalisé 2 de ${email}`
                        : `a modifié le champ personnalisé 2 de ${email} en « ${newValue} » (auparavant « ${previousValue} »)`;
                },
                leftWorkspace: (nameOrEmail: string) => `${nameOrEmail} a quitté l’espace de travail`,
                removeMember: (email: string, role: string) => `a supprimé ${role} ${email}`,
                removedConnection: (connectionName: AllConnectionName) => `a supprimé la connexion à ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                addedConnection: (connectionName: AllConnectionName) => `connecté à ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: 'a quitté la discussion',
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `le compte bancaire professionnel ${maskedBankAccountNumber} a été automatiquement verrouillé en raison d’un problème lié soit au remboursement, soit au règlement de la Carte Expensify. Veuillez corriger le problème dans vos <a href="${linkURL}">paramètres d’espace de travail</a>.`,
                leftTheChatWithName: (nameOrEmail: string) => `${nameOrEmail ? `${nameOrEmail}: ` : ''} a quitté la discussion`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `Ouvrez l'application mobile Expensify pour examiner votre transaction de${amountAndMerchantText ? ` ${amountAndMerchantText}` : ''}`;
                },
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `Les remboursements globaux ont été activés par ${adminName} sur le compte n° ${bankName ? `${bankName} ` : ''} se terminant par ${lastFour}. Les taux de change exacts et les frais ne peuvent pas être prévisualisés avant le paiement lorsque les notes de frais transfrontalières sont payées automatiquement. Consultez vos <a href="${autoPaySettingsURL}">paramètres de paiement automatique</a> pour plus d’informations sur les taux et les frais.`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `Les fonds devraient maintenant arriver d’ici le ${expectedDate}.`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `Bonne nouvelle, les fonds devraient maintenant arriver d’ici le ${expectedDate}.`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `Les fonds sont arrivés le ${arrivalDate}.`,
                reimbursementArrivedWithoutDate: 'Fonds reçus.',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `Paiement échoué : ${reason}. Les fonds reviendront très probablement, mais le paiement peut encore aboutir avec retard. Surveillez une nouvelle mise à jour. Discutez avec <concierge-link>Concierge</concierge-link>.`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: 'la banque du destinataire l’a rejeté',
                    wrongAccountNumber: 'numéro de compte incorrect',
                    wrongAccountDetails: 'numéro de compte ou code bancaire incorrect',
                    wrongBankCode: 'code bancaire incorrect',
                    wrongBranchCode: 'code guichet incorrect',
                    wrongAccountType: 'type de compte incorrect',
                    wrongCardNumber: 'numéro de carte incorrect',
                    wrongCardType: "la banque du destinataire n'accepte pas ce type de carte",
                    wrongName: 'le nom du titulaire du compte ne correspond pas',
                    wrongPhoneNumber: 'numéro de téléphone du destinataire incorrect',
                    wrongIdNumber: 'numéro d’identification du destinataire incorrect',
                    wrongRutNumber: 'numéro fiscal du destinataire incorrect',
                    taxIdNotMatching: "le numéro d'identification fiscale ne correspond pas au nom du bénéficiaire",
                    wrongCurrency: 'le compte du destinataire est dans une autre devise',
                    accountDoesNotExist: 'le compte n’existe pas dans la banque du bénéficiaire',
                    externalIdentifierDetailsHaveChanged: 'les coordonnées bancaires du bénéficiaire ont changé',
                    accountClosed: 'le compte du destinataire est fermé',
                    accountFrozen: 'le compte du bénéficiaire est gelé',
                    accountBlocked: 'le compte du destinataire est bloqué',
                    accountLimitReached: 'le compte du bénéficiaire a atteint une limite',
                    taxIdSuspended: 'le numéro d’identification fiscale du bénéficiaire est suspendu',
                    cannotAcceptFrom3rdParty: 'la banque du bénéficiaire n’accepte pas les paiements de tiers',
                    creditingAccountForbidden: 'le compte du bénéficiaire ne peut pas être crédité',
                    businessPaymentsForbidden: "le compte du destinataire n'accepte pas les paiements professionnels",
                    returnRequestedByRecipient: 'le destinataire a demandé qu’il soit renvoyé',
                    fundsNotExpectedReturned: 'la banque du bénéficiaire ne s’y attendait pas et l’a retourné',
                    duplicateEntry: 'la banque du bénéficiaire l’a considéré comme un paiement en double',
                    mandateNotFilledIn: "le bénéficiaire n'a pas rempli le formulaire de sa banque à temps",
                    requestForInformationExpired: 'une demande d’informations complémentaires a expiré',
                    wrongReference: 'la référence de paiement a été rejetée',
                    wrongPaymentPurpose: 'le motif du paiement a été rejeté',
                    senderRequestedToCancel: 'le paiement a été annulé',
                    technicalIssue: 'un problème technique chez notre partenaire de paiement',
                    technicalIssueRetryable: 'un problème technique chez notre partenaire de paiement, qui réessaiera',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) =>
                    `Les fonds ont été renvoyés au compte bancaire ${bankAccountLastFour}. Vous pouvez réessayer le paiement.`,
                reimbursementRefundedWithoutBankAccount: 'Les fonds ont été renvoyés. Vous pouvez réessayer le paiement.',
                reimbursementHeld:
                    'Paiement en attente pendant que notre partenaire termine un examen. Attendez une autre mise à jour. Discutez avec <concierge-link>Concierge</concierge-link>.',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `Paiement effectué, les fonds devraient arriver d’ici le ${expectedDate}.`,
                reimbursementReleasedWithoutDate: 'Paiement effectué.',
            },
            error: {
                invalidCredentials: 'Identifiants invalides, veuillez vérifier la configuration de votre connexion.',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}: {summary: string; count: number; date: string}) => ({
            one: `${summary} pour ${count} jour jusqu’au ${date}`,
            other: `${summary} pour ${count} jours jusqu’au ${date}`,
        }),
        oooEventSummaryPartialDay: (summary: string, timePeriod: string, date: string) => `${summary} du ${timePeriod} le ${date}`,
        startTimer: 'Démarrer le minuteur',
        stopTimer: (duration: string) => `Arrêter le minuteur (${duration})`,
        scheduleOOO: 'Planifier une absence',
        scheduleOOOTitle: 'Planifier une absence du bureau',
        date: 'Date de début',
        endDate: 'Date de fin',
        time: 'Heure (format 24 heures)',
        durationAmount: 'Durée',
        durationUnit: 'Unité',
        leaveType: 'Type de congé',
        normalOOO: 'Absent normal',
        reason: 'Raison',
        workingPercentage: 'Pourcentage de travail',
        dateRequired: 'La date de début est obligatoire.',
        endDateBeforeStart: 'La date de fin ne peut pas être antérieure à la date de début.',
        invalidTimeFormat: 'Veuillez entrer une heure valide au format 24 heures (par ex. 14:30).',
        enterANumber: 'Veuillez saisir un nombre.',
        hour: 'heures',
        day: 'jours',
        week: 'semaines',
        month: 'mois',
    },
    footer: {
        features: 'Fonctionnalités',
        expenseManagement: 'Gestion des dépenses',
        spendManagement: 'Gestion des dépenses',
        expenseReports: 'Notes de frais',
        companyCreditCard: 'Carte de crédit professionnelle',
        receiptScanningApp: 'Application de numérisation de reçus',
        billPay: 'Paiement des factures',
        invoicing: 'Facturation',
        CPACard: 'Carte CPA',
        payroll: 'Paie',
        travel: 'Déplacements',
        resources: 'Ressources',
        expensifyApproved: 'ExpensifyApprouvé !',
        pressKit: 'Kit de presse',
        support: 'Assistance',
        expensifyHelp: 'ExpensifyHelp',
        terms: 'Conditions d’utilisation',
        privacy: 'Confidentialité',
        learnMore: 'En savoir plus',
        aboutExpensify: 'À propos d’Expensify',
        blog: 'Blog',
        jobs: 'Emplois',
        expensifyOrg: 'Expensify.org',
        investorRelations: 'Relations avec les investisseurs',
        getStarted: 'Commencer',
        createAccount: 'Créer un nouveau compte',
        logIn: 'Se connecter',
    },
    allStates: COMMON_CONST.STATES as States,
    allCountries: CONST.ALL_COUNTRIES as AllCountries,
    accessibilityHints: {
        navigateToChatsList: 'Revenir à la liste des discussions',
        chatWelcomeMessage: 'Message de bienvenue du chat',
        navigatesToChat: 'Accède à une discussion',
        newMessageLineIndicator: 'Indicateur de nouvelle ligne de message',
        chatMessage: 'Message de chat',
        lastChatMessagePreview: 'Aperçu du dernier message de discussion',
        workspaceName: 'Nom de l’espace de travail',
        chatUserDisplayNames: 'Noms d’affichage des membres de discussion',
        scrollToNewestMessages: 'Aller au dernier message',
        scrollToActionBadgeTarget: "Aller à l'action nécessitant votre attention",
        preStyledText: 'Texte pré-stylé',
        viewAttachment: 'Afficher la pièce jointe',
        contextMenuAvailable: 'Menu contextuel disponible. Appuyez sur Shift+F10 pour l’ouvrir.',
        contextMenuAvailableMacOS: 'Menu contextuel disponible. Appuyez sur VO-Shift-M pour l’ouvrir.',
        contextMenuAvailableNative: 'Menu contextuel disponible. Appuyez deux fois et maintenez pour l’ouvrir.',
        selectAllFeatures: 'Sélectionner toutes les fonctionnalités',
        selectAllTransactions: 'Sélectionner toutes les transactions',
        selectAllItems: 'Sélectionner tous les éléments',
        openActionsMenu: 'Ouvrir le menu des actions',
        selectAllCategories: 'Sélectionner toutes les catégories',
        selectAllDistanceRates: 'Sélectionner tous les taux de distance',
        selectAllTags: 'Sélectionner toutes les étiquettes',
        selectAllTaxes: 'Sélectionner toutes les taxes',
        selectAllPerDiemRates: 'Sélectionner tous les taux de per diem',
        selectAllMembers: 'Sélectionner tous les membres',
        selectAllValues: 'Sélectionner toutes les valeurs',
        selectAllRules: 'Sélectionner toutes les règles',
        chatDetails: (chatName: string) => `Détails de ${chatName}`,
    },
    parentReportAction: {
        deletedReport: 'Note de frais supprimée',
        deletedMessage: 'Message supprimé',
        deletedExpense: 'Dépense supprimée',
        reversedTransaction: 'Transaction annulée',
        deletedTask: 'Tâche supprimée',
        hiddenMessage: 'Message masqué',
    },
    threads: {
        thread: 'Fil',
        replies: 'Réponses',
        reply: 'Répondre',
        from: 'De',
        in: 'dans',
        parentNavigationSummary: (reportName?: string, workspaceName?: string) => `De ${reportName}${workspaceName ? `dans ${workspaceName}` : ''}`,
    },
    qrCodes: {
        qrCode: 'Code QR',
        copy: 'Copier l’URL',
        copied: 'Copié !',
    },
    moderation: {
        flagDescription: 'Tous les messages signalés seront envoyés à un modérateur pour examen.',
        chooseAReason: 'Choisissez une raison de signalement ci-dessous :',
        spam: 'Spam',
        spamDescription: 'Promotion non sollicitée hors sujet',
        inconsiderate: 'Irrespectueux',
        inconsiderateDescription: 'Formulations insultantes ou irrespectueuses, aux intentions douteuses',
        intimidation: 'Intimidation',
        intimidationDescription: 'Poursuivre un programme de manière agressive malgré des objections valables',
        bullying: 'Harcèlement',
        bullyingDescription: 'Cibler un individu pour obtenir l’obéissance',
        harassment: 'Harcèlement',
        harassmentDescription: 'Comportement raciste, misogyne ou autre comportement largement discriminatoire',
        assault: 'Agression',
        assaultDescription: 'Attaque émotionnelle ciblée spécifiquement avec l’intention de nuire',
        flaggedContent: 'Ce message a été signalé comme enfreignant nos règles de communauté et son contenu a été masqué.',
        hideMessage: 'Masquer le message',
        revealMessage: 'Afficher le message',
        levelOneResult: 'Envoie un avertissement anonyme et le message est signalé pour examen.',
        levelTwoResult: 'Message masqué dans le canal, avertissement anonyme ajouté et message signalé pour examen.',
        levelThreeResult: 'Message supprimé du canal, avertissement anonyme ajouté et message signalé pour examen.',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: 'Inviter à soumettre des dépenses',
        inviteToChat: 'Inviter uniquement à discuter',
        nothing: 'Ne rien faire',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: 'Accepter',
        decline: 'Refuser',
    },
    actionableMentionTrackExpense: {
        submitToFriend: 'Soumettre à un ami',
        submitToEmployer: 'Soumettre à mon employeur',
        categorize: 'Catégorisez-la',
        share: 'Partager avec mon comptable',
        nothing: 'Rien pour l’instant',
    },
    teachersUnitePage: {
        teachersUnite: 'Enseignants unis',
        joinExpensifyOrg:
            'Rejoignez Expensify.org pour éliminer l’injustice dans le monde entier. La campagne actuelle « Teachers Unite » soutient les enseignants partout en partageant le coût des fournitures scolaires essentielles.',
        iKnowATeacher: 'Je connais un enseignant',
        iAmATeacher: 'Je suis enseignant',
        personalKarma: {
            title: 'Activer le Karma personnel',
            description: 'Faites un don de 1 $ à Expensify.org pour chaque tranche de 500 $ dépensée chaque mois',
            stopDonationsPrompt: 'Êtes-vous sûr de vouloir arrêter de faire des dons à Expensify.org ?',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: 'Excellent ! Veuillez partager leurs coordonnées afin que nous puissions les contacter.',
        introSchoolPrincipal: 'Présentation de la direction de votre école',
        schoolPrincipalVerifyExpense:
            'Expensify.org partage le coût des fournitures scolaires essentielles afin que les élèves issus de foyers à faible revenu puissent bénéficier d’une meilleure expérience d’apprentissage. Le directeur ou la directrice de votre établissement devra vérifier vos dépenses.',
        principalFirstName: 'Prénom du titulaire',
        principalLastName: 'Nom de famille du principal',
        principalWorkEmail: 'Adresse e-mail professionnelle principale',
        updateYourEmail: 'Mettre à jour votre adresse e-mail',
        updateEmail: "Mettre à jour l'adresse e-mail",
        schoolMailAsDefault: (contactMethodsRoute: string) =>
            `Avant de continuer, veuillez définir votre adresse e-mail scolaire comme méthode de contact par défaut. Vous pouvez le faire dans Paramètres > Profil > <a href="${contactMethodsRoute}">Méthodes de contact</a>.`,
        error: {
            enterPhoneEmail: 'Saisissez une adresse e-mail ou un numéro de téléphone valide',
            enterEmail: 'Saisissez une adresse e-mail',
            enterValidEmail: 'Saisissez une adresse e-mail valide',
            tryDifferentEmail: 'Veuillez essayer une autre adresse e-mail',
        },
    },
    cardTransactions: {
        notActivated: 'Non activé',
        outOfPocket: 'Remboursable',
        companySpend: 'Non remboursable',
        personalCard: 'Carte personnelle',
        companyCard: 'Carte d’entreprise',
        expensifyCard: 'Carte Expensify',
        travelBilling: 'Facturation de voyages consolidée',
        travelCard: 'Carte de voyage',
    },
    distance: {
        addStop: 'Ajouter un arrêt',
        address: 'Adresse',
        reuseRoute: 'Réutiliser l’itinéraire',
        reusePriorRoute: 'Réutiliser l’itinéraire précédent',
        choosePreviousRoute: 'Choisissez un itinéraire précédent ci-dessous :',
        findARoute: 'Trouver un itinéraire',
        lastUsed: ({date}: {date: string}) => `Dernière utilisation le ${date}`,
        end: 'Fin',
        waypointDescription: {
            start: 'Démarrer',
            stop: 'Arrêter',
        },
        mapPending: {
            title: 'En attente de mappage',
            subtitle: 'La carte sera générée lorsque vous serez de retour en ligne',
            onlineSubtitle: 'Un instant, nous configurons la carte',
            errorTitle: 'Erreur de carte',
            errorSubtitle: 'Une erreur s’est produite lors du chargement de la carte. Veuillez réessayer.',
        },
        error: {
            selectSuggestedAddress: 'Veuillez sélectionner une adresse suggérée ou utiliser la position actuelle',
            mapOrGpsDistanceRequired: {
                title: 'Exiger une saisie GPS ou cartographique',
                description: 'Cet espace de travail requiert des dépenses kilométriques calculées soit sur la base d’une carte, soit suivies par GPS.',
            },
        },
        odometer: {
            startReading: 'Commencer la lecture',
            endReading: 'Fin de lecture',
            saveForLater: 'Enregistrer pour plus tard',
            totalDistance: 'Distance totale',
            startMessageWeb:
                'Ajoutez une photo de votre compteur kilométrique prise au <strong>début</strong> de votre trajet. Faites glisser un fichier ici ou choisissez-en un à télécharger.',
            endMessageWeb: 'Ajoutez une photo du compteur kilométrique prise à la <strong>fin</strong> de votre trajet. Faites glisser un fichier ici ou choisissez-en un à télécharger.',
            startTitle: 'Photo du compteur de départ',
            endTitle: 'Photo du compteur (arrivée)',
            deleteOdometerPhoto: 'Supprimer la photo du compteur kilométrique',
            deleteOdometerPhotoConfirmation: 'Voulez-vous vraiment supprimer cette photo de l’odomètre ?',
            cameraAccessRequired: "L'accès à l'appareil photo est requis pour prendre des photos.",
            snapPhotoStart: '<muted-text-label>Prenez une photo de votre compteur kilométrique au <strong>début</strong> de votre trajet.</muted-text-label>',
            snapPhotoEnd: '<muted-text-label>Prenez une photo de votre compteur kilométrique à la <strong>fin</strong> de votre trajet.</muted-text-label>',
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `Original : ${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `Suppression de ${distance} mile de trajet domicile-travail`,
                    other: `${distance} miles de trajet domicile-travail supprimés`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `${distance} kilomètre de trajet domicile-travail supprimé`,
                    other: `${distance} kilomètres de trajet domicile-travail supprimés`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `${distance} ${unit} de trajet domicile-travail supprimé(s) en fonction de ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">paramètres de distance de l’espace de travail</a>` : 'paramètres de distance de l’espace de travail'}.`,
        },
    },
    gps: {
        error: {
            failedToStart: 'Échec du démarrage du suivi de la localisation.',
            failedToGetPermissions: 'Échec de l’obtention des autorisations de localisation requises.',
        },
        trackingDistance: 'Suivi de la distance...',
        stopped: 'Arrêté',
        start: 'Démarrer',
        stop: 'Arrêter',
        save: 'Enregistrer',
        resume: 'Reprendre',
        discard: 'Ignorer',
        edit: 'Modifier',
        editStop: "Modifier l'arrêt",
        totalDistance: 'Distance totale',
        discardDistanceTrackingModal: {
            title: 'Abandonner le suivi de distance',
            prompt: 'Êtes-vous sûr(e) ? Cela supprimera votre parcours en cours et ne pourra pas être annulé.',
            confirm: 'Abandonner le suivi de distance',
        },
        zeroDistanceTripModal: {
            title: 'Impossible de créer la dépense',
            prompt: 'Vous ne pouvez pas créer une dépense avec le même lieu de départ et d’arrivée.',
        },
        locationRequiredModal: {
            title: 'Accès à la localisation requis',
            prompt: 'Veuillez autoriser l’accès à la localisation dans les réglages de votre appareil pour commencer le suivi de distance GPS.',
            allow: 'Autoriser',
        },
        androidBackgroundLocationRequiredModal: {
            title: 'Accès à la localisation en arrière-plan requis',
            prompt: 'Veuillez autoriser l’accès à la localisation en arrière-plan dans les réglages de votre appareil (option « Toujours autoriser ») pour lancer le suivi de distance GPS.',
        },
        preciseLocationRequiredModal: {
            title: 'Localisation précise requise',
            prompt: 'Veuillez activer la « localisation précise » dans les réglages de votre appareil pour commencer le suivi de distance GPS.',
        },
        desktop: {
            title: 'Suivez la distance sur votre téléphone',
            subtitle: 'Enregistrez automatiquement les miles ou kilomètres avec le GPS et transformez instantanément les trajets en dépenses.',
            button: 'Télécharger l’application',
        },
        notification: {
            title: 'Suivi GPS en cours',
            body: 'Allez dans l’application pour terminer',
        },
        continueGpsTripModal: {
            title: 'Continuer l’enregistrement GPS du trajet ?',
            prompt: 'On dirait que l’application s’est fermée pendant votre dernier trajet GPS. Souhaitez-vous continuer l’enregistrement de ce trajet ?',
            confirm: 'Poursuivre le déplacement',
            cancel: 'Voir le voyage',
        },
        signOutWarningTripInProgress: {
            title: 'Suivi GPS en cours',
            prompt: 'Voulez-vous vraiment abandonner le voyage et vous déconnecter ?',
            confirm: 'Ignorer et se déconnecter',
        },
        switchToODWarningTripInProgress: {
            title: 'Suivi GPS en cours',
            prompt: 'Voulez-vous vraiment arrêter le suivi GPS et passer à Expensify Classic ?',
            confirm: 'Arrêter et changer',
        },
        switchAccountWarningTripInProgress: {
            title: 'Suivi GPS en cours',
            prompt: 'Voulez-vous vraiment arrêter le suivi GPS et changer de compte ?',
            confirm: 'Arrêter et passer à autre chose',
        },
        locationServicesRequiredModal: {
            title: 'Accès à la localisation requis',
            confirm: 'Ouvrir les paramètres',
            prompt: 'Veuillez autoriser l’accès à la localisation dans les réglages de votre appareil pour commencer le suivi de distance GPS.',
        },
        gpsFloatingPillText: 'Suivi GPS en cours...',
        liveActivity: {subtitle: 'Suivi de la distance', button: 'Voir la progression', lockScreenBadgeText: 'Distance', lockScreenTrackingText: 'Suivi...'},
    },
    reportCardLostOrDamaged: {
        screenTitle: 'relevé de notes perdu ou endommagé',
        nextButtonLabel: 'Suivant',
        reasonTitle: 'Pourquoi avez-vous besoin d’une nouvelle carte ?',
        cardDamaged: 'Ma carte a été endommagée',
        cardLostOrStolen: 'Ma carte a été perdue ou volée',
        confirmAddressTitle: 'Veuillez confirmer l’adresse postale pour votre nouvelle carte.',
        cardDamagedInfo: 'Votre nouvelle carte arrivera dans 2 à 3 jours ouvrables. Votre carte actuelle continuera de fonctionner jusqu’à l’activation de la nouvelle.',
        cardLostOrStolenInfo: 'Votre carte actuelle sera définitivement désactivée dès que votre commande sera passée. La plupart des cartes arrivent sous quelques jours ouvrables.',
        address: 'Adresse',
        deactivateCardButton: 'Désactiver la carte',
        shipNewCardButton: 'Envoyer une nouvelle carte',
        addressError: 'L’adresse est obligatoire',
        reasonError: 'Le motif est obligatoire',
        successTitle: 'Votre nouvelle carte est en route !',
        successDescription: 'Vous devrez l’activer une fois qu’elle sera arrivée dans quelques jours ouvrables. En attendant, vous pouvez utiliser une carte virtuelle.',
    },
    eReceipt: {
        guaranteed: 'e-reçu garanti',
        transactionDate: 'Date de transaction',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: 'Démarrez une discussion, <success><strong>parrainez un ami</strong></success>.',
            header: 'Commencez une discussion, parrainez un ami',
            closeAccessibilityLabel: 'Fermer, démarrer un chat, parrainer un ami, bannière',
            body: 'Vous voulez que vos amis utilisent Expensify, eux aussi ? Il vous suffit de commencer une discussion avec eux et nous nous occupons du reste.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: 'Soumettez une dépense, <success><strong>parrainez votre équipe</strong></success>.',
            header: 'Soumettez une dépense, parrainez votre équipe',
            closeAccessibilityLabel: 'Fermer, soumettre une dépense, parrainer votre équipe, bannière',
            body: 'Vous voulez que votre équipe utilise Expensify, elle aussi ? Soumettez-leur simplement une dépense et nous nous occupons du reste.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: 'Parrainer un ami',
            body: 'Vous voulez que vos amis utilisent Expensify, eux aussi ? Discutez, payez ou partagez simplement une dépense avec eux et nous nous chargeons du reste. Ou partagez simplement votre lien d’invitation !',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: 'Parrainer un ami',
            header: 'Parrainer un ami',
            body: 'Vous voulez que vos amis utilisent Expensify, eux aussi ? Discutez, payez ou partagez simplement une dépense avec eux et nous nous chargeons du reste. Ou partagez simplement votre lien d’invitation !',
        },
        copyReferralLink: 'Copier le lien d’invitation',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `Discutez avec votre chargé de compte dans <a href="${href}">${adminReportName}</a> pour obtenir de l'aide`,
        default: `Envoyez un message à <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link> pour obtenir de l’aide pour la configuration`,
    },
    violations: {
        allTagLevelsRequired: 'Tous les tags sont obligatoires',
        autoReportedRejectedExpense: 'Cette dépense a été rejetée.',
        billableExpense: 'Facturable n’est plus valide',
        cashExpenseWithNoReceipt: (formattedLimit?: string) => `Reçu obligatoire${formattedLimit ? `au-delà de ${formattedLimit}` : ''}`,
        categoryNotAllowed: 'Catégorie non autorisée',
        categoryOutOfPolicy: 'Catégorie plus valide',
        conversionSurcharge: (surcharge: number) => `Surcharge de conversion de ${surcharge}% appliquée`,
        customUnitOutOfPolicy: 'Taux non valide pour cet espace de travail',
        duplicatedTransaction: 'Doublon potentiel',
        fieldRequired: 'Les champs de note de frais sont obligatoires',
        futureDate: 'Date future non autorisée',
        inactiveVendor: 'Fournisseur plus valide',
        invoiceMarkup: (invoiceMarkup: number) => `Majoration de ${invoiceMarkup} %`,
        maxAge: (maxAge: number) => `Date antérieure de plus de ${maxAge} jours`,
        missingCategory: 'Catégorie manquante',
        missingComment: 'Description requise pour la catégorie sélectionnée',
        missingAttendees: 'Plusieurs participants sont requis pour cette catégorie',
        missingTag: (tagName?: string) => `${tagName ?? 'tag'} manquant`,
        modifiedAmount: (type?: ViolationDataType, displayPercentVariance?: number) => {
            switch (type) {
                case 'distance':
                    return 'Le montant diffère de la distance calculée';
                case 'card':
                    return 'Montant supérieur à la transaction par carte';
                default:
                    if (displayPercentVariance) {
                        return `Montant supérieur de ${displayPercentVariance}% au reçu scanné`;
                    }
                    return 'Montant supérieur au reçu scanné';
            }
        },
        modifiedDate: 'La date diffère du reçu scanné',
        increasedDistance: (formattedRouteDistance?: string) =>
            formattedRouteDistance ? `La distance dépasse l'itinéraire calculé de ${formattedRouteDistance}` : "La distance dépasse l'itinéraire calculé",
        nonExpensiworksExpense: 'Dépense non Expensiworks',
        overAutoApprovalLimit: (formattedLimit: string) => `La dépense dépasse la limite d’auto-approbation de ${formattedLimit}`,
        overCategoryLimit: (formattedLimit: string) => `Montant dépassant la limite de catégorie de ${formattedLimit}/personne`,
        overLimit: (formattedLimit: string) => `Montant dépassant la limite de ${formattedLimit}/personne`,
        overTripLimit: (formattedLimit: string) => `Montant dépassant la limite de ${formattedLimit}/trajet`,
        overLimitAttendee: (formattedLimit: string) => `Montant dépassant la limite de ${formattedLimit}/personne`,
        perDayLimit: (formattedLimit: string) => `Montant dépassant la limite quotidienne de catégorie de ${formattedLimit}/personne`,
        receiptNotSmartScanned: 'Détails du reçu et de la dépense ajoutés manuellement.',
        receiptRequired: (formattedLimit?: string, category?: string) => {
            if (formattedLimit && category) {
                return `Reçu requis au-delà de la limite de catégorie de ${formattedLimit}`;
            }
            if (formattedLimit) {
                return `Reçu requis au-delà de ${formattedLimit}`;
            }
            if (category) {
                return `Reçu requis au-delà de la limite de catégorie`;
            }
            return 'Reçu obligatoire';
        },
        itemizedReceiptRequired: (formattedLimit?: string) => `Reçu détaillé requis${formattedLimit ? `au-delà de ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes: string | string[]) => {
            const preMessage = 'Dépense interdite :';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `alcool`;
                    case 'gambling':
                        return `jeux d’argent`;
                    case 'tobacco':
                        return `tabac`;
                    case 'adultEntertainment':
                        return `divertissement pour adultes`;
                    case 'hotelIncidentals':
                        return `Frais annexes d'hôtel`;
                    case 'giftCard':
                        return `achats de cartes-cadeaux`;
                    case 'handwrittenReceipt':
                        return `reçus manuscrits`;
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
        reviewRequired: 'Examen requis',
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
                return 'Impossible d’associer automatiquement le reçu en raison d’une connexion bancaire rompue.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return 'Impossible d’associer automatiquement le reçu en raison d’un problème bancaire temporaire. Veuillez réessayer ultérieurement.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return 'Impossible d’associer automatiquement le reçu, car votre connexion bancaire doit être réauthentifiée.';
                    }
                    return isMarkAsCash
                        ? `Impossible de faire correspondre automatiquement le reçu, car votre connexion bancaire nécessite une nouvelle authentification. Marquez-le comme espèces pour ignorer, ou <a href="${connectionLink}">reconnectez-vous</a> pour faire correspondre le reçu.`
                        : `Impossible d’associer automatiquement le reçu, car la connexion à votre banque nécessite une nouvelle authentification. <a href="${connectionLink}">Reconnectez-vous</a> pour associer le reçu.`;
                }
                return isAdmin
                    ? `La connexion bancaire nécessite une nouvelle authentification. <a href="${companyCardPageURL}">Reconnectez-vous pour faire correspondre le reçu</a>`
                    : 'La connexion bancaire doit être réauthentifiée. Demandez à un administrateur de la reconnecter pour faire correspondre le reçu.';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return 'Impossible d’associer automatiquement le reçu en raison d’une connexion bancaire rompue.';
                }
                return isMarkAsCash
                    ? `Impossible d’associer automatiquement le reçu en raison d’une connexion carte défectueuse. Marquez-le comme espèce pour ignorer, ou <a href="${connectionLink}">réparez la carte</a> pour faire correspondre le reçu.`
                    : `Impossible d’associer automatiquement le reçu en raison d’une connexion carte défectueuse. <a href="${connectionLink}">Réparez la carte</a> pour associer le reçu.`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin
                    ? `Connexion bancaire interrompue. <a href="${companyCardPageURL}">Reconnecter pour faire correspondre le reçu</a>`
                    : 'Connexion bancaire rompue. Demandez à un administrateur de la reconnecter pour faire correspondre le reçu.';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin ? `Demandez à ${member} de le marquer comme espèces ou attendez 7 jours et réessayez` : 'En attente de fusion avec la transaction par carte.';
            }
            return '';
        },
        brokenConnection530Error: 'Reçu en attente en raison d’une connexion bancaire rompue',
        brokenConnection531Error: 'Impossible d’associer automatiquement le reçu en raison d’un problème bancaire temporaire. Veuillez réessayer ultérieurement.',
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Reçu en attente en raison d’une connexion bancaire rompue. Veuillez résoudre le problème dans les <a href="${workspaceCompanyCardRoute}">Cartes d’entreprise</a>.</muted-text-label>`,
        memberBrokenConnectionError: 'Reçu en attente en raison d’une connexion bancaire rompue. Veuillez demander à un administrateur de l’espace de travail de résoudre le problème.',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Reçu en attente car la connexion bancaire doit être ré-authentifiée. Veuillez résoudre le problème dans les <a href="${workspaceCompanyCardRoute}">Cartes d’entreprise</a>.</muted-text-label>`,
        memberReauthConnectionError:
            'Reçu en attente car la connexion bancaire doit être ré-authentifiée. Veuillez demander à un administrateur de l’espace de travail de résoudre le problème.',
        markAsCashToIgnore: 'Marquer comme paiement en espèces pour l’ignorer et demander un paiement.',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: 'commerçant', date: 'date', amount: 'montant'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                const fieldList = translated.join(translated.length > 2 ? ', ' : ' et ');
                return `L’analyse du reçu a échoué — champ(s) manquant(s) : ${fieldList}.${canEdit ? ' Saisir les détails manuellement.' : ''}`;
            }
            return `L’analyse du reçu a échoué.${canEdit ? 'Saisir les détails manuellement.' : ''}`;
        },
        receiptGeneratedWithAI: 'Reçu potentiellement généré par IA',
        someTagLevelsRequired: (tagName?: string) => `${tagName ?? 'Tag'} manquant`,
        tagOutOfPolicy: (tagName?: string) => `${tagName ?? 'Tag'} n’est plus valide`,
        taxAmountChanged: 'Le montant de la taxe a été modifié',
        taxOutOfPolicy: (taxName?: string) => `${taxName ?? 'Tax'} n’est plus valide`,
        taxRateChanged: 'Le taux de taxe a été modifié',
        taxRequired: 'Taux de taxe manquant',
        none: 'Aucun',
        taxCodeToKeep: 'Choisissez le code de taxe à conserver',
        tagToKeep: 'Choisissez le tag à conserver',
        isTransactionReimbursable: 'Choisir si la transaction est remboursable',
        merchantToKeep: 'Choisissez quel commerçant conserver',
        descriptionToKeep: 'Choisissez quelle description conserver',
        categoryToKeep: 'Choisissez la catégorie à conserver',
        isTransactionBillable: 'Choisir si la transaction est facturable',
        keepThisOne: 'Garder celui-ci',
        confirmDetails: `Confirmez les informations que vous conservez`,
        confirmDuplicatesInfo: `Les doublons que vous ne conservez pas seront mis à la disposition du déclarant pour qu’il les supprime.`,
        confirmDuplicatesRemovedInfo: `Les doublons que vous ne conservez pas seront supprimés.`,
        hold: 'Cette dépense a été mise en attente',
        resolvedDuplicates: 'a résolu le doublon',
        companyCardRequired: 'Achats par carte d’entreprise obligatoires',
        noRoute: 'Veuillez sélectionner une adresse valide',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `Le taux n’est valable que du ${startDate} au ${endDate}`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `Le taux n’est valable qu’à partir du ${startDate}`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `Le taux n’est valable que jusqu’au ${endDate}`,
        cannotMergeDuplicates: 'Vous ne pouvez fusionner des dépenses que sur des notes de frais à l’état de brouillon ou en circulation. Retirez-la puis réessayez.',
        overCategoryLimitPerNight: (formattedLimit: string) => `Tarif de nuit supérieur à la limite de catégorie de ${formattedLimit}/personne`,
        shortName: {
            allTagLevelsRequired: 'Tous les tags sont obligatoires',
            autoReportedRejectedExpense: 'Dépense rejetée',
            billableExpense: 'Facturable n’est plus valide',
            cashExpenseWithNoReceipt: 'Reçu obligatoire',
            categoryNotAllowed: 'Catégorie non autorisée',
            categoryOutOfPolicy: 'Catégorie n’est plus valide',
            companyCardRequired: 'Carte d’entreprise requise',
            conversionSurcharge: 'Surcharge de conversion appliquée',
            customUnitOutOfPolicy: 'Taux non valide pour l’espace de travail',
            customUnitRateOutOfDateRange: 'Taux en dehors des dates valides',
            duplicatedTransaction: 'Doublon potentiel',
            fieldRequired: 'Champ de note de frais obligatoire',
            futureDate: 'Date future non autorisée',
            hold: 'Dépense en attente',
            inactiveVendor: 'Fournisseur n’est plus valide',
            increasedDistance: 'La distance dépasse l’itinéraire',
            invoiceMarkup: 'Facture annotée',
            itemizedReceiptRequired: 'Reçu détaillé requis',
            maxAge: 'Date antérieure à l’ancienneté maximale de la dépense',
            missingAttendees: 'Participants obligatoires',
            missingCategory: 'Catégorie manquante',
            missingComment: 'Description obligatoire',
            missingTag: 'Tag manquant',
            modifiedAmount: 'Montant modifié',
            modifiedDate: 'Date de modification',
            noRoute: 'Aucun itinéraire valide',
            nonExpensiworksExpense: 'Dépense hors Expensiworks',
            overAutoApprovalLimit: 'Au-delà de la limite d’auto-approbation',
            overCategoryLimit: 'Limite de catégorie dépassée',
            overLimit: 'Au-delà de la limite',
            overTripLimit: 'Au-delà de la limite de voyage',
            perDayLimit: 'Au-dessus de la limite quotidienne',
            prohibitedExpense: 'Dépense interdite',
            receiptGeneratedWithAI: 'Reçu potentiellement généré par IA',
            receiptNotSmartScanned: 'Reçu ajouté manuellement',
            receiptRequired: 'Reçu obligatoire',
            rter: 'En attente de correspondance de carte',
            smartscanFailed: 'L’analyse du reçu a échoué',
            someTagLevelsRequired: 'Tag obligatoire',
            tagOutOfPolicy: 'Tag n’est plus valide',
            overLimitAttendee: 'Nombre de personnes dépassé',
            customRules: 'Violation de règle personnalisée',
            ruleViolation: 'Violation de règle',
            taxAmountChanged: 'Montant de la taxe modifié',
            taxOutOfPolicy: 'Taux de taxe n’est plus valide',
            taxRateChanged: 'Taux d’imposition modifié',
            taxRequired: 'Taux de taxe manquant',
            nonDefaultAmount: 'Montant non par défaut',
            nonDefaultBillable: 'Paramètre facturable non par défaut',
            nonDefaultCategory: 'Catégorie non par défaut',
            nonDefaultComment: 'Description non par défaut',
            nonDefaultMerchant: 'Commerçant non par défaut',
            nonDefaultReimbursable: 'Paramètre de remboursement non par défaut',
            nonDefaultTag: 'Tag non par défaut',
            nonDefaultTax: 'Taxe non par défaut',
            nonDefaultVendor: 'Fournisseur non par défaut',
        },
        ruleViolation: {
            fallback: 'Viole la politique de dépenses',
            anyExpense: "N'importe quelle dépense",
            expense: (adjectives: string) => (adjectives ? `Dépense ${adjectives}` : 'Dépense'),
            perDiem: 'indemnité journalière',
            notExpenseType: (expenseType: string) => `pas une ${expenseType}`,
            billable: {enabled: 'Facturable', disabled: 'Non refacturable'},
            reimbursable: {enabled: 'Remboursable', disabled: 'Non remboursable'},
            withoutCategory: 'sans catégorie',
            fromMerchant: (merchant: string) => `de la part de ${merchant}`,
            notFromMerchant: (merchant: string) => `pas de ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `des marchands contenant ${merchant}`,
            notFromMerchantsContaining: (merchant: string) => `ne provenant pas de marchands contenant ${merchant}`,
            withVendor: (vendor: string) => `avec le fournisseur ${vendor}`,
            withoutVendor: (vendor: string) => `sans fournisseur ${vendor}`,
            fromVendor: (vendor: string) => `de ${vendor}`,
            notFromVendor: (vendor: string) => `pas de ${vendor}`,
            overAmount: (amount: string) => `plus de ${amount}`,
            amountOrMore: (amount: string) => `${amount} ou plus`,
            underAmount: (amount: string) => `inférieur à ${amount}`,
            amountOrLess: (amount: string) => `${amount} ou moins`,
            withoutTag: 'sans tag',
            tagged: (tag: string) => `tagué ${tag}`,
            inCurrency: (currency: string) => `en ${currency}`,
            notInCurrency: (currency: string) => `pas en ${currency}`,
            paidInCurrency: (currency: string) => `payé en ${currency}`,
            notPaidInCurrency: (currency: string) => `non payé en ${currency}`,
            attachment: 'une pièce jointe',
            attribute: (attribute: string) => `un(e) ${attribute}`,
            withAttributes: (attributes: string) => `avec ${attributes}`,
            withoutAttributes: (attributes: string) => `sans ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `chez ${merchantCode}`,
        },
        nonDefaultAmount: 'Le montant diffère du paramètre par défaut de l’espace de travail',
        nonDefaultBillable: 'Facturable différent du paramètre par défaut de l’espace de travail',
        nonDefaultCategory: 'La catégorie diffère de celle par défaut de l’espace de travail',
        nonDefaultComment: 'La description diffère de la valeur par défaut de l’espace de travail',
        nonDefaultMerchant: 'Le commerçant diffère de l’espace de travail par défaut',
        nonDefaultReimbursable: 'Différente du paramètre par défaut de l’espace de travail pour les remboursements',
        nonDefaultTag: 'Le tag diffère du paramètre par défaut de l’espace de travail',
        nonDefaultTax: 'Taxe différente de celle de l’espace de travail par défaut',
        nonDefaultVendor: 'Le fournisseur diffère de celui de l’espace de travail par défaut',
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName: string) => `${fieldName} est obligatoire`,
        reportContainsExpensesWithViolations: 'La note de frais contient des dépenses avec des violations.',
        reportHasErrors: 'La note de frais contient des erreurs.',
    },
    violationDismissal: {
        rter: {
            manual: 'a marqué ce reçu comme payé en espèces',
        },
        duplicatedTransaction: {
            manual: 'a résolu le doublon',
        },
    },
    videoPlayer: {
        play: 'Lecture',
        pause: 'Pause',
        fullscreen: 'Plein écran',
        playbackSpeed: 'Vitesse de lecture',
        expand: 'Agrandir',
        mute: 'Couper le son',
        unmute: 'Réactiver le son',
        normal: 'Normal',
    },
    exitSurvey: {
        header: 'Avant de partir',
        reasonPage: {
            title: 'Veuillez nous dire pourquoi vous partez',
            subtitle: 'Avant de partir, veuillez nous dire pourquoi vous souhaitez passer à Expensify Classic.',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'J’ai besoin d’une fonctionnalité qui n’est disponible que dans Expensify Classic.',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Je ne comprends pas comment utiliser le nouveau Expensify.',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Je comprends comment utiliser le nouveau Expensify, mais je préfère Expensify Classic.',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Quelle fonctionnalité dont vous avez besoin n’est pas disponible dans le nouveau Expensify ?',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Que cherchez-vous à faire ?',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Pourquoi préférez-vous Expensify Classic ?',
        },
        responsePlaceholder: 'Votre réponse',
        thankYou: 'Merci pour ce retour !',
        thankYouSubtitle: 'Vos réponses nous aideront à créer un meilleur produit pour accomplir vos tâches. Merci beaucoup !',
        goToExpensifyClassic: 'Passer à Expensify Classic',
        offlineTitle: 'On dirait que vous êtes bloqué ici...',
        offline:
            'Vous semblez être hors ligne. Malheureusement, Expensify Classic ne fonctionne pas hors ligne, mais le nouveau Expensify, oui. Si vous préférez utiliser Expensify Classic, réessayez lorsque vous aurez une connexion Internet.',
        quickTip: 'Astuce rapide…',
        quickTipSubTitle: 'Vous pouvez aller directement sur Expensify Classic en visitant expensify.com. Ajoutez-le à vos favoris pour y accéder plus facilement !',
        bookACall: 'Réserver un appel',
        bookACallTitle: 'Souhaitez-vous parler à un chef de produit ?',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: 'Discuter directement sur les dépenses et les notes de frais',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: 'Possibilité de tout faire sur mobile',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: 'Voyages et dépenses à la vitesse d’un chat',
        },
        bookACallTextTop: 'En passant à Expensify Classic, vous ne profiterez pas de :',
        bookACallTextBottom:
            'Nous serions ravis d’organiser un appel avec vous pour comprendre pourquoi. Vous pouvez réserver un appel avec l’un de nos chefs de produit senior pour discuter de vos besoins.',
        takeMeToExpensifyClassic: 'M’emmener vers Expensify Classic',
        goBackJustOnce: 'Revenir une seule fois',
    },
    systemMessage: {
        mergedWithCashTransaction: 'a fait correspondre un reçu à cette transaction',
        mergedExpenseDeleted: 'a fusionné des dépenses et en a déplacé une vers Supprimées',
    },
    subscription: {
        authenticatePaymentCard: 'Authentifier la carte de paiement',
        mobileReducedFunctionalityMessage: 'Vous ne pouvez pas modifier votre abonnement dans l’application mobile.',
        badge: {
            freeTrial: ({count}: {count: number}) => ({
                one: `Essai gratuit : il reste ${count} jour`,
                other: `Essai gratuit : il reste ${count} jours`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: 'Vos informations de paiement ne sont plus à jour',
                subtitle: (date: string) => `Mettez à jour votre carte de paiement avant le ${date} pour continuer à utiliser toutes vos fonctionnalités préférées.`,
            },
            policyOwnerAmountOwedOverdue: {
                title: "Votre paiement n'a pas pu être traité",
                subtitle: (date?: string, purchaseAmountOwed?: string) =>
                    date && purchaseAmountOwed
                        ? `Votre frais du ${date} de ${purchaseAmountOwed} n’a pas pu être traité. Veuillez ajouter une carte de paiement pour régler le montant dû.`
                        : 'Veuillez ajouter une carte de paiement pour régler le montant dû.',
            },
            policyOwnerUnderInvoicing: {
                title: 'Vos informations de paiement ne sont plus à jour',
                subtitle: (date: string) => `Votre paiement est en retard. Veuillez régler votre facture avant le ${date} pour éviter une interruption de service.`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: 'Vos informations de paiement ne sont plus à jour',
                subtitle: 'Votre paiement est en retard. Veuillez régler votre facture.',
            },
            billingDisputePending: {
                title: 'Votre carte n’a pas pu être débitée',
                subtitle: (amountOwed: number, cardEnding: string) =>
                    `Vous avez contesté le débit de ${amountOwed} sur la carte se terminant par ${cardEnding}. Votre compte sera verrouillé jusqu’à ce que le litige soit résolu avec votre banque.`,
            },
            cardAuthenticationRequired: {
                title: 'Votre carte de paiement n’a pas été entièrement authentifiée.',
                subtitle: (cardEnding: string) => `Veuillez terminer le processus d’authentification pour activer votre carte de paiement se terminant par ${cardEnding}.`,
            },
            insufficientFunds: {
                title: 'Votre carte n’a pas pu être débitée',
                subtitle: (amountOwed: number) =>
                    `Votre carte de paiement a été refusée pour insuffisance de fonds. Veuillez réessayer ou ajouter une nouvelle carte de paiement pour régler votre solde en attente de ${amountOwed}.`,
            },
            cardExpired: {
                title: 'Votre carte n’a pas pu être débitée',
                subtitle: (amountOwed: number) => `Votre carte de paiement a expiré. Veuillez ajouter une nouvelle carte de paiement pour régler votre solde impayé de ${amountOwed}.`,
            },
            cardExpireSoon: {
                title: 'Votre carte expire bientôt',
                subtitle:
                    'Votre carte de paiement expirera à la fin de ce mois. Cliquez sur le menu à trois points ci-dessous pour la mettre à jour et continuer à utiliser toutes vos fonctionnalités préférées.',
            },
            retryBillingSuccess: {
                title: 'Succès !',
                subtitle: 'Votre carte a été débitée avec succès.',
            },
            retryBillingError: {
                title: 'Votre carte n’a pas pu être débitée',
                subtitle:
                    'Avant de réessayer, veuillez appeler directement votre banque pour autoriser les frais Expensify et lever tout blocage. Sinon, essayez d’ajouter une autre carte de paiement.',
            },
            cardOnDispute: (amountOwed: string, cardEnding: string) =>
                `Vous avez contesté le débit de ${amountOwed} sur la carte se terminant par ${cardEnding}. Votre compte sera verrouillé jusqu’à ce que le litige soit résolu avec votre banque.`,
            preTrial: {
                title: 'Commencer un essai gratuit',
                subtitle: 'Étape suivante, <a href="#">complétez votre liste de configuration</a> pour que votre équipe puisse commencer à déclarer des dépenses.',
            },
            trialStarted: {
                title: ({count}: {count: number}) => ({
                    one: `Essai : il reste ${count} jour !`,
                    other: `Essai : il reste ${count} jours !`,
                }),
                badgeTitle: ({count}: {count: number}) => ({
                    one: `Il reste ${count} jour !`,
                    other: `Il reste ${count} jours !`,
                }),
                subtitle: 'Ajoutez une carte de paiement pour continuer à utiliser toutes vos fonctionnalités préférées.',
            },
            trialEnded: {
                title: 'Votre période d’essai gratuite est terminée',
                subtitle: 'Ajoutez une carte de paiement pour continuer à utiliser toutes vos fonctionnalités préférées.',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `Votre abonnement prend fin le ${date}`,
                subtitle: 'Activez le renouvellement automatique pour conserver votre tarif actuel.',
                manage: 'Gérer',
            },
            earlyDiscount: {
                claimOffer: 'Profiter de l’offre',
                subscriptionPageTitle: (discountType: number) =>
                    `<strong>${discountType} % de réduction sur votre première année !</strong> Ajoutez simplement une carte de paiement et commencez un abonnement annuel.`,
                onboardingChatTitle: (discountType: number) => `Offre limitée : ${discountType} % de réduction sur votre première année !`,
                subtitle: (days: number, hours: number, minutes: number, seconds: number) => `Réclamer dans ${days > 0 ? `${days}j :` : ''}${hours}h : ${minutes}m : ${seconds}s`,
            },
            travelInvoiceOverdue: {
                title: 'Votre facture de voyage est en retard de paiement',
                subtitle: (date: string) => `Payez votre facture de voyage avant le ${date} pour continuer à réserver des voyages.`,
            },
            travelInvoiceOverdueLocked: {
                title: 'La réservation de voyages est en pause',
                subtitle: 'Votre facture de voyage est en retard de paiement. Payez-la pour pouvoir à nouveau réserver des voyages.',
            },
        },
        cardSection: {
            title: 'Paiement',
            subtitle: 'Ajoutez une carte pour payer votre abonnement Expensify.',
            addCardButton: 'Ajouter une carte de paiement',
            addPaymentCardTitle: 'Ajouter une carte de paiement',
            addCard: 'Ajouter une carte',
            cardInfo: (name: string, expiration: string, currency: string) => `Nom : ${name}, Expiration : ${expiration}, Devise : ${currency}`,
            cardNextPayment: (nextPaymentDate: string) => `Votre prochaine date de paiement est le ${nextPaymentDate}.`,
            cardEnding: (cardNumber: string) => `Carte se terminant par ${cardNumber}`,
            changeCard: 'Modifier la carte de paiement',
            changeCurrency: 'Modifier la devise de paiement',
            cardNotFound: 'Aucune carte de paiement ajoutée',
            retryPaymentButton: 'Réessayer le paiement',
            authenticatePayment: 'Authentifier le paiement',
            requestRefund: 'Demander un remboursement',
            requestRefundModal: {
                full: 'Obtenir un remboursement est facile, il vous suffit de rétrograder votre compte avant votre prochaine date de facturation et vous recevrez un remboursement. <br /> <br /> Attention : rétrograder votre compte signifie que votre (vos) espace(s) de travail sera (seront) supprimé(s). Cette action est irréversible, mais vous pouvez toujours créer un nouvel espace de travail si vous changez d’avis.',
                confirm: 'Supprimer l’(les) espace(s) de travail et rétrograder',
            },
            viewPaymentHistory: 'Voir l’historique des paiements',
        },
        yourPlan: {
            title: 'Votre offre',
            exploreAllPlans: 'Découvrir toutes les offres',
            customPricing: 'Tarification personnalisée',
            asLowAs: (price: string) => `à partir de ${price} par membre actif/mois`,
            pricePerMemberMonth: (price: string) => `${price} par membre/mois`,
            pricePerMemberPerMonth: (price: string) => `${price} par membre et par mois`,
            perMemberMonth: 'par membre/mois',
            collect: {
                title: 'Encaisser',
                description: 'L’offre pour petites entreprises qui vous offre les dépenses, les voyages et le chat.',
                priceAnnual: (lower: string, upper: string) => `De ${lower}/membre actif avec la Carte Expensify à ${upper}/membre actif sans la Carte Expensify.`,
                pricePayPerUse: (lower: string, upper: string) => `De ${lower}/membre actif avec la Carte Expensify à ${upper}/membre actif sans la Carte Expensify.`,
                benefit1: 'Numérisation des reçus',
                benefit2: 'Remboursements',
                benefit3: 'Gestion des cartes d’entreprise',
                benefit4: 'Approbations de dépenses et de voyages',
                benefit5: 'Réservations de voyage et règles',
                benefit6: 'Intégrations QuickBooks/Xero',
                benefit7: 'Discuter des dépenses, notes de frais et salons',
                benefit8: 'Assistance IA et humaine',
            },
            control: {
                title: 'Contrôle',
                description: 'Gestion des dépenses, des voyages et des discussions pour les grandes entreprises.',
                priceAnnual: (lower: string, upper: string) => `De ${lower}/membre actif avec la Carte Expensify à ${upper}/membre actif sans la Carte Expensify.`,
                pricePayPerUse: (lower: string, upper: string) => `De ${lower}/membre actif avec la Carte Expensify à ${upper}/membre actif sans la Carte Expensify.`,
                benefit1: 'Tout ce qui est inclus dans l’offre Collect',
                benefit2: 'Flux d’approbation multi-niveaux',
                benefit3: 'Règles de dépenses personnalisées',
                benefit4: 'Intégrations ERP (NetSuite, Sage Intacct, Oracle, Certinia)',
                benefit5: 'Intégrations RH (Gusto, TriNet, Workday)',
                benefit6: 'SAML/SSO',
                benefit7: 'Analyses et rapports personnalisés',
                benefit8: 'Budgétisation',
            },
            thisIsYourCurrentPlan: 'Ceci est votre formule actuelle',
            downgrade: 'Rétrograder vers Collect',
            upgrade: 'Passer à Control',
            addMembers: 'Ajouter des membres',
            saveWithExpensifyTitle: 'Économisez avec la Carte Expensify',
            saveWithExpensifyDescription: 'Utilisez notre calculateur d’économies pour voir comment le cash back de la Carte Expensify peut réduire votre facture Expensify.',
            saveWithExpensifyButton: 'En savoir plus',
            plan: 'Forfait',
        },
        compareModal: {
            comparePlans: 'Comparer les offres',
            subtitle: `<muted-text>Débloquez les fonctionnalités dont vous avez besoin avec l’offre qui vous convient. <a href="${CONST.PRICING}">Consultez notre page de tarifs</a> pour une ventilation complète des fonctionnalités de chacune de nos offres.</muted-text>`,
        },
        details: {
            title: 'Détails de l’abonnement',
            annual: 'Abonnement annuel',
            creditBalance: 'Solde créditeur',
            taxExempt: 'Demander le statut d’exonération fiscale',
            taxExemptEnabled: 'Exonéré d’impôt',
            payPerUse: 'Paiement à l’usage',
            subscriptionSize: 'Taille de l’abonnement',
            zeroCommitment: 'Aucun engagement au tarif annuel d’abonnement réduit',
        },
        subscriptionSize: {
            title: 'Taille de l’abonnement',
            yourSize: 'La taille de votre abonnement correspond au nombre de places disponibles qui peuvent être occupées par n’importe quel membre actif au cours d’un mois donné.',
            eachMonth:
                'Chaque mois, votre abonnement couvre jusqu’au nombre de membres actifs défini ci-dessus. Chaque fois que vous augmentez la taille de votre abonnement, vous démarrez un nouvel abonnement de 12 mois avec cette nouvelle taille.',
            note: 'Remarque : un membre actif est toute personne qui a créé, modifié, soumis, approuvé, remboursé ou exporté des données de dépenses liées à votre espace de travail d’entreprise.',
            confirmDetails: 'Confirmez les détails de votre nouvel abonnement annuel :',
            subscriptionSize: 'Taille de l’abonnement',
            activeMembers: (size: number) => `${size} membres actifs/mois`,
            subscriptionRenews: 'Renouvellement de l’abonnement',
            youCantDowngrade: 'Vous ne pouvez pas changer pour une offre inférieure pendant votre abonnement annuel.',
            youAlreadyCommitted: (size: number, date: string) =>
                `Vous avez déjà souscrit un abonnement annuel de ${size} membres actifs par mois jusqu’au ${date}. Vous pouvez passer à un abonnement à l’utilisation le ${date} en désactivant le renouvellement automatique.`,
            error: {
                size: 'Veuillez saisir une taille d’abonnement valide',
                sameSize: 'Veuillez saisir un nombre différent de la taille actuelle de votre abonnement',
            },
        },
        paymentCard: {
            addPaymentCard: 'Ajouter une carte de paiement',
            enterPaymentCardDetails: 'Saisissez les informations de votre carte de paiement',
            security: 'Expensify est conforme à la norme PCI-DSS, utilise un chiffrement de niveau bancaire et une infrastructure redondante pour protéger vos données.',
            learnMoreAboutSecurity: 'En savoir plus sur notre sécurité.',
        },
        expensifyCode: {
            title: 'Code Expensify',
            discountCode: 'Code de réduction',
            enterCode: 'Saisissez un code Expensify à appliquer à votre abonnement.',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `Vous bénéficierez de ${promoDiscount}% de réduction sur vos ${validBillingCycles ? `${validBillingCycles} ` : ''}prochaines facturations.`,
            apply: 'Appliquer',
            error: {
                invalid: "Ce code n'est pas valide",
            },
        },
        paymentHistory: {
            title: 'Afficher l’historique des paiements',
            subtitle: 'Votre historique complet des paiements mensuels facturés sur ce compte.',
            payments: 'Paiements',
            inclTax: 'incl. taxes',
            empty: 'Aucun paiement pour l’instant.',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 utilisateur actif',
                other: `${count} utilisateurs actifs`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 membre',
                other: `${count} membres`,
            }),
            state: {paid: 'Payé', cleared: 'Compensé', failed: 'Échec', refunded: 'Remboursé', disputed: 'Contesté', balanceTransfer: 'Virement de solde'},
            details: 'Détails du paiement',
            badge: {
                balanceTransferTo: ({email}: {email: string}) => `Virement de solde à ${email}`,
                balanceTransferFrom: ({email}: {email: string}) => `Virement de solde de ${email}`,
                disputedPending: ({date}: {date: string}) => `Contesté le ${date} (En attente)`,
                disputedRefunded: ({date}: {date: string}) => `Contesté le ${date} (Remboursé)`,
                disputedClosed: ({date}: {date: string}) => `Contesté le ${date} (Clôturé)`,
                refundedOn: ({date}: {date: string}) => `Remboursé le ${date}`,
                refundedAmountOn: ({amount, date}: {amount: string; date: string}) => `${amount} remboursé le ${date}`,
            },
            billedTo: 'Facturé à',
            activity: 'Activité',
            findActiveUser: 'Rechercher un utilisateur actif',
            findMember: 'Rechercher un membre',
            viewReceipt: 'Voir le reçu',
            viewInvoice: 'Voir la facture',
        },
        subscriptionSettings: {
            title: 'Paramètres d’abonnement',
            annual: 'Annuel',
            autoRenew: 'Renouvellement automatique',
            autoIncrease: 'Augmenter automatiquement les licences annuelles',
            disableAutoRenew: 'Désactiver le renouvellement automatique',
            helpUsImprove: 'Aidez-nous à améliorer Expensify',
            whatsMainReason: 'Quelle est la principale raison pour laquelle vous désactivez le renouvellement automatique ?',
            renewsOn: (date: string) => `Se renouvelle le ${date}.`,
            pricingConfiguration: 'Le prix dépend de la configuration. Pour le prix le plus bas, choisissez un abonnement annuel et obtenez la Carte Expensify.',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>En savoir plus sur notre <a href="${CONST.PRICING}">page de tarification</a> ou discutez avec notre équipe dans votre ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">salon #admins.</a>` : 'Salon #admins.'}</muted-text>`,
            estimatedPrice: 'Prix estimé',
            changesBasedOn: 'Cela varie en fonction de votre utilisation de la Carte Expensify et des options d’abonnement ci-dessous.',
            collectBillingDescription: 'Les espaces de travail Collect sont facturés mensuellement par membre, sans engagement annuel.',
            pricing: 'Tarification',
            subscriptionType: 'Type d’abonnement',
            memberCount: ({count}: {count: number}) => ({
                one: '1 membre',
                other: `${count} membres`,
            }),
            sizeNotSet: `<muted-text-label>Si vous ne définissez pas maintenant la taille de votre abonnement, nous la définirons automatiquement en fonction du nombre de membres actifs de votre premier mois. <a href="${CONST.PRICING}">En savoir plus</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `${code} appliqué`,
            addExpensifyCode: 'Ajouter le code Expensify',
            saveWithAnnualSubscription: 'Économisez avec un abonnement annuel',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `Économisez jusqu’à ${amountWithCurrency}/mois par membre actif. Des places supplémentaires sont ajoutées automatiquement lorsque le nombre d’utilisateurs actifs dépasse votre abonnement, ce qui prolonge votre date de fin annuelle.`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>Pour le prix le plus bas, choisissez un abonnement annuel et obtenez la Carte Expensify. En savoir plus sur notre <a href="${CONST.PRICING}">page des tarifs</a> ou discutez avec notre équipe dans votre ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">salon #admins.</a>` : 'Salon #admins.'}</muted-text>`,
            secretExpensifyCodeApplied: 'Code Expensify appliqué',
        },
        cancelSubscription: {
            title: "Annuler l'abonnement",
            subtitle: 'Quelle est la principale raison pour laquelle vous souhaitez résilier votre abonnement ?',
            subscriptionCanceled: {
                title: 'Abonnement annulé',
                subtitle: 'Votre abonnement annuel a été annulé.',
                info: 'Si vous souhaitez continuer à utiliser votre/vos espace(s) de travail à l’utilisation, tout est prêt.',
                preventFutureActivity: (workspacesListRoute: string) =>
                    `Si vous souhaitez empêcher toute activité et tout prélèvement futurs, vous devez <a href="${workspacesListRoute}">supprimer votre/vos espace(s) de travail</a>. Notez que lorsque vous supprimez votre/vos espace(s) de travail, vous serez facturé pour toute activité en cours survenue durant le mois civil en cours.`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `Pour éviter toute activité et facturation futures, <a href="${workspacesListRoute}">archivez tous vos espaces de travail payants</a>. Les espaces de travail archivés ayant une activité facturable au cours du mois en cours seront tout de même inclus dans votre facture.`,
            },
            requestSubmitted: {
                title: 'Demande soumise',
                subtitle:
                    'Merci de nous avoir informés que vous souhaitez résilier votre abonnement. Nous examinons votre demande et nous vous contacterons bientôt via votre discussion avec <concierge-link>Concierge</concierge-link>.',
            },
            acknowledgement: `En demandant une résiliation, je reconnais et j’accepte qu’Expensify n’a aucune obligation d’accéder à une telle demande en vertu des <a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>Conditions d’utilisation</a> d’Expensify ou de tout autre contrat de services applicable entre Expensify et moi, et qu’Expensify conserve toute latitude quant à l’acceptation ou non de cette demande.`,
        },
    },
    feedbackSurvey: {
        tooLimited: 'Les fonctionnalités doivent être améliorées',
        tooExpensive: 'Trop cher',
        inadequateSupport: 'Service client insuffisant',
        businessClosing: 'Fermeture, réduction d’effectifs ou acquisition de l’entreprise',
        additionalInfoTitle: 'Vers quel logiciel passez-vous et pourquoi ?',
        additionalInfoInputLabel: 'Votre réponse',
    },
    roomChangeLog: {
        updateRoomDescription: 'définir la description de la salle sur :',
        clearRoomDescription: 'a effacé la description du salon',
        changedRoomAvatar: 'a modifié l’avatar du salon',
        removedRoomAvatar: 'a supprimé l’avatar du salon',
    },
    delegate: {
        switchAccount: 'Changer de compte :',
        copilotDelegatedAccess: 'Copilot : Accès délégué',
        copilotDelegatedAccessDescription: 'Autoriser les autres membres et agents à accéder à votre compte.',
        learnMoreAboutDelegatedAccess: "En savoir plus sur l'accès délégué",
        addCopilot: 'Ajouter un copilote',
        switch: 'Changer',
        copilot: 'Copilot',
        membersCanAccessYourAccount: 'Ces membres peuvent accéder à votre compte :',
        youCanAccessTheseAccounts: 'Vous pouvez accéder à ces comptes :',
        role: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Complet';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Limité';
                default:
                    return '';
            }
        },
        genericError: "Oups, une erreur s'est produite. Veuillez réessayer.",
        onBehalfOfMessage: (delegator: string) => `au nom de ${delegator}`,
        accessLevel: 'Niveau d’accès',
        confirmCopilot: 'Confirmez votre copilote ci-dessous.',
        accessLevelDescription:
            'Choisissez un niveau d’accès ci-dessous. Les accès Complet et Limité permettent tous deux aux copilotes de voir toutes les conversations et toutes les dépenses.',
        roleDescription: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Autorisez un autre membre à effectuer toutes les actions dans votre compte, en votre nom. Cela inclut les discussions, soumissions, approbations, paiements, mises à jour des paramètres, et plus encore.';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Autoriser un autre membre à effectuer la plupart des actions dans votre compte, en votre nom. À l’exception des approbations, paiements, rejets et mises en attente.';
                default:
                    return '';
            }
        },
        removeCopilot: 'Supprimer le copilote',
        removeCopilotConfirmation: 'Voulez-vous vraiment supprimer ce copilote ?',
        changeAccessLevel: 'Modifier le niveau d’accès',
        makeSureItIsYou: 'Vérifions que c’est bien vous',
        enterSecurityCode: (contactMethod: string) => `Veuillez saisir le code de sécurité envoyé à ${contactMethod} pour ajouter un copilote. Il devrait arriver dans une minute ou deux.`,
        enterSecurityCodeUpdate: (contactMethod: string) => `Veuillez saisir le code de sécurité envoyé à ${contactMethod} pour mettre à jour votre copilote.`,
        notAllowed: 'Pas si vite…',
        noAccessMessage: Str.dedent(`
            En tant que copilote, vous n’avez pas accès à cette page. Désolé !
        `),
        notAllowedMessage: (accountOwnerEmail: string) =>
            `En tant que <a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">copilote</a> pour ${accountOwnerEmail}, vous n’avez pas l’autorisation d’effectuer cette action. Désolé !`,
        removeCopilotAccess: 'Supprimer mon accès copilote',
        removeCopilotAccessTitle: "Supprimer l'accès copilote ?",
        removeCopilotAccessConfirmation: (delegatorName: string) =>
            `Êtes-vous sûr de vouloir supprimer votre accès copilote au compte Expensify de ${delegatorName} ? Cette action est irréversible.`,
        removeCopilotAccessConfirm: "Supprimer l'accès",
        copilotAccess: 'Accès Copilot',
        leaveAccount: 'Quitter le compte',
        leaveAccountConfirmationText: 'Vous reviendrez à votre propre compte. Vous ne serez pas complètement déconnecté.',
    },
    debug: {
        debug: 'Déboguer',
        details: 'Détails',
        JSON: 'JSON',
        reportActions: 'Actions',
        reportActionPreview: 'Aperçu',
        nothingToPreview: 'Rien à prévisualiser',
        editJson: 'Modifier le JSON :',
        preview: 'Aperçu :',
        missingProperty: ({propertyName}: {propertyName: string}) => `${propertyName} manquant`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `Propriété non valide : ${propertyName} - Attendu : ${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `Valeur non valide - Valeurs attendues : ${expectedValues}`,
        missingValue: 'Valeur manquante',
        createReportAction: 'Créer une note de frais',
        reportAction: 'Action sur la note de frais',
        report: 'Note de frais',
        transaction: 'Transaction',
        violations: 'Infractions',
        transactionViolation: 'Infraction de transaction',
        hint: 'Les modifications de données ne seront pas envoyées au backend',
        textFields: 'Champs de texte',
        numberFields: 'Champs numériques',
        booleanFields: 'Champs booléens',
        constantFields: 'Champs constants',
        dateTimeFields: 'Champs DateTime',
        date: 'Date',
        time: 'Heure',
        none: 'Aucun',
        visibleInLHN: 'Visible dans la LHN',
        GBR: 'GBR',
        RBR: 'RBR',
        true: 'vrai',
        false: 'faux',
        viewReport: 'Afficher la note de frais',
        viewTransaction: 'Afficher la transaction',
        createTransactionViolation: 'Créer une infraction de transaction',
        reasonVisibleInLHN: {
            hasDraftComment: 'A un commentaire brouillon',
            hasGBR: 'A GBR',
            hasRBR: 'A un RBR',
            pinnedByUser: 'Épinglé par le membre',
            hasIOUViolations: 'Présente des irrégularités de dette IOU',
            hasAddWorkspaceRoomErrors: 'Présente des erreurs d’ajout de salle d’espace de travail',
            isUnread: 'Est non lu (mode concentration)',
            isArchived: 'Est archivé (mode le plus récent)',
            isSelfDM: 'Est un message privé à soi-même',
            isFocused: 'Est temporairement focalisé',
        },
        reasonGBR: {
            hasJoinRequest: 'A une demande d’adhésion (salon admin)',
            isUnreadWithMention: 'Est non lu avec mention',
            isWaitingForAssigneeToCompleteAction: 'En attente que l’assigné termine l’action',
            hasChildReportAwaitingAction: 'Une note de frais enfant est en attente d’action',
            hasUnresolvedCardFraudAlert: 'A une alerte de fraude de carte non résolue',
            hasDEWApproveFailed: 'L’approbation DEW a échoué',
        },
        reasonRBR: {
            hasErrors: 'Contient des erreurs dans les données de la note de frais ou des actions de note de frais',
            hasViolations: 'Contient des violations',
            hasTransactionThreadViolations: 'Présente des violations de fil de transaction',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: 'Une note de frais est en attente d’action',
            theresAReportWithErrors: 'Il y a une note de frais avec des erreurs',
            theresAWorkspaceWithCustomUnitsErrors: 'Il existe un espace de travail avec des erreurs d’unités personnalisées',
            theresAProblemWithAWorkspaceMember: 'Il y a un problème avec un membre de l’espace de travail',
            theresAProblemWithAWorkspaceReimbursementExport: 'Un problème est survenu avec un paramètre d’exportation de connexion d’espace de travail.',
            theresAProblemWithAContactMethod: 'Un problème est survenu avec une méthode de contact',
            aContactMethodRequiresVerification: 'Une méthode de contact nécessite une vérification',
            theresAProblemWithAPaymentMethod: 'Un problème est survenu avec un moyen de paiement',
            theresAProblemWithAWorkspace: 'Il y a un problème avec un espace de travail',
            theresAProblemWithYourReimbursementAccount: 'Un problème est survenu avec votre compte de remboursement',
            theresABillingProblemWithYourSubscription: 'Un problème de facturation est survenu avec votre abonnement',
            yourSubscriptionHasBeenSuccessfullyRenewed: 'Votre abonnement a été renouvelé avec succès',
            theresWasAProblemDuringAWorkspaceConnectionSync: 'Un problème est survenu lors de la synchronisation de connexion de l’espace de travail',
            theresAProblemWithYourWallet: 'Il y a un problème avec votre portefeuille',
            theresAProblemWithYourWalletTerms: 'Il y a un problème avec les conditions de votre portefeuille',
            aBankAccountIsLocked: 'Un compte bancaire est verrouillé',
            completeHrSetup: 'Terminer la configuration RH',
            theresAProblemWithAnHRConnection: 'Un problème est survenu avec une connexion RH',
            theresAProblemWithYourAgent: 'Il y a un problème avec votre/vos agent(s)',
            theresAProblemWithAGmailConnection: 'Un problème est survenu avec une connexion Gmail',
        },
    },
    emptySearchView: {
        takeATestDrive: 'Faites un essai',
    },
    migratedUserWelcomeModal: {
        title: 'Bienvenue dans le nouveau Expensify !',
        subtitle: 'Il contient tout ce que vous aimez dans notre expérience classique, avec tout un tas d’améliorations pour vous faciliter encore plus la vie :',
        confirmText: 'C’est parti !',
        helpText: 'Essayer la démo de 2 minutes',
        features: {
            search: 'Recherche plus puissante sur mobile, sur le web et sur ordinateur',
            concierge: 'IA Concierge intégrée pour vous aider à automatiser vos dépenses',
            chat: 'Discutez sur chaque dépense pour résoudre les questions rapidement',
        },
    },
    submitPlanWelcomeModal: {
        title: 'Vous voulez un forfait employé GRATUIT ?',
        description: "N'attendez pas que votre entreprise adopte Expensify. Nous avons créé un forfait gratuit rien que pour vous :",
        confirmText: 'Obtenir le forfait gratuit',
        dismissText: 'Non merci',
        features: {
            getReimbursed: 'Soyez remboursé plus vite, directement dans Expensify',
            buildReports: 'Créez des rapports de dépenses en quelques secondes',
            categorize: 'Catégorisez vos dépenses',
            inviteBoss: 'Invitez votre responsable quand vous êtes prêt',
        },
    },
    productMarketingWindow: {
        member: {
            heading: 'Le kilométrage en pilote automatique',
            body: 'Accédez directement à vos trajets fréquents et corrigez l’emplacement d’un arrêt sans tout recommencer.',
        },
        admin: {
            heading: 'Le kilométrage géré automatiquement',
            body: 'Des taux kilométriques qui se mettent à jour d’eux-mêmes, et un contrôle total sur la façon dont les trajets sont enregistrés.',
        },
    },
    productTrainingTooltip: {
        conciergeLHNGBR: '<tooltip>Commencez <strong>ici&nbsp;!</strong></tooltip>',
        accountSwitcher: '<tooltip>Vous pouvez désormais copiloter un autre compte&nbsp;!</tooltip>',
        outstandingFilter: '<tooltip>Filtrer les dépenses\nqui <strong>doivent être approuvées</strong></tooltip>',
        scanTestDriveTooltip: '<tooltip>Envoyez ce reçu pour\n<strong>terminer l’essai !</strong></tooltip>',
        gpsTooltip: '<tooltip>Suivi GPS en cours ! Lorsque vous avez terminé, arrêtez le suivi ci-dessous.</tooltip>',
        hasFilterNegation: '<tooltip>Recherchez les dépenses sans reçus à l’aide de <strong>-has:receipt</strong>.</tooltip>',
        mileageRateAutoUpdated: '<tooltip>Nous avons mis à jour le taux en fonction de votre date de voyage.</tooltip>',
        markAllAsRead: '<tooltip>Faites un clic droit pour <strong>tout marquer comme lu</strong>.</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>Faites un appui long pour <strong>tout marquer comme lu</strong>.</tooltip>',
        connectionsMoved: 'Toutes vos connexions au même endroit',
    },
    discardChangesConfirmation: {
        title: 'Ignorer les modifications ?',
        body: 'Voulez-vous vraiment abandonner les modifications que vous avez effectuées ?',
        confirmText: 'Ignorer les modifications',
    },
    scheduledCall: {
        book: {
            title: 'Planifier un appel',
            description: 'Trouvez un créneau qui vous convient.',
            slots: ({date}: {date: string}) => `<muted-text>Horaires disponibles pour le <strong>${date}</strong></muted-text>`,
        },
        confirmation: {
            title: 'Confirmer l’appel',
            description: 'Assurez-vous que les détails ci-dessous vous conviennent. Une fois que vous aurez confirmé l’appel, nous enverrons une invitation avec plus d’informations.',
            setupSpecialist: 'Votre chargé de compte',
            meetingLength: 'Durée de la réunion',
            dateTime: 'Date et heure',
            minutes: '30 minutes',
        },
        callScheduled: 'Appel planifié',
    },
    autoSubmitModal: {
        title: 'Tout est en ordre et a été soumis !',
        description: 'Tous les avertissements et violations ont été effacés, donc :',
        submittedExpensesTitle: 'Ces dépenses ont été soumises',
        submittedExpensesDescription: 'Ces dépenses ont été envoyées à votre approbateur, mais elles peuvent encore être modifiées tant qu’elles ne sont pas approuvées.',
        pendingExpensesTitle: 'Les dépenses en attente ont été déplacées',
        pendingExpensesDescription: 'Toutes les dépenses en attente sur carte ont été déplacées vers une note de frais distincte jusqu’à leur comptabilisation.',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: 'Faites un essai de 2 minutes',
        },
        banner: {
            currentlyTestDrivingExpensify: 'Vous êtes actuellement en train de tester Expensify',
            readyForTheRealThing: 'Prêt pour de vrai ?',
            getStarted: 'Commencer',
        },
        employeeInviteMessage: (name: string) => `# ${name} vous a invité à tester Expensify
Salut ! Je nous ai obtenu *3 mois gratuits* pour tester Expensify, la manière la plus rapide de gérer les dépenses.

Voici un *reçu test* pour vous montrer comment ça fonctionne :`,
    },
    export: {
        downloadStatementPDF: 'Télécharger le relevé',
        basicExport: 'Export basique',
        reportLevelExport: 'Toutes les données - niveau note de frais',
        expenseLevelExport: 'Toutes les données - niveau dépense',
        multipleTaxExport: 'Export canadien à taxes multiples',
        reconciliationAllExpenses: 'Rapprochement - Toutes les dépenses',
        exportInProgress: 'Export en cours',
        conciergeWillSend: 'Concierge vous enverra le fichier sous peu.',
        currentView: 'Vue actuelle',
        currentViewGroupsOnly: 'Vue actuelle (groupes uniquement)',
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
        receiptsFailedBody: "Vos reçus n'ont pas pu être téléchargés. Veuillez réessayer plus tard.",
        noReceiptsTitle: 'Aucun reçu à télécharger',
        noReceiptsBody: "Aucune des dépenses de ce rapport n'a de reçus téléchargeables.",
        receiptsPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} reçus sur ${total} ont été exportés avec succès. Si le téléchargement ne s'est pas lancé automatiquement, utilisez le bouton ci-dessous.`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Close',
        truncatedBody: 'Attention ! Cet export était trop volumineux et a été limité aux 50 000 premières notes de frais correspondant à votre recherche.',
    },
    domain: {
        notVerified: 'Non vérifié',
        retry: 'Réessayer',
        requestSent: 'Demande envoyée',
        requestAccessError: "Nous n'avons pas pu envoyer votre demande. Veuillez réessayer.",
        verifyDomain: {
            title: 'Vérifier le domaine',
            beforeProceeding: ({domainName}: {domainName: string}) =>
                `Avant de continuer, vérifiez que vous possédez le domaine <strong>${domainName}</strong> en mettant à jour ses paramètres DNS.`,
            accessYourDNS: ({domainName}: {domainName: string}) => `Accédez à votre fournisseur DNS et ouvrez les paramètres DNS pour <strong>${domainName}</strong>.`,
            addTXTRecord: 'Ajoutez l’enregistrement TXT suivant :',
            saveChanges: 'Enregistrez les modifications et revenez ici pour vérifier votre domaine.',
            youMayNeedToConsult: `Vous devrez peut-être consulter le service informatique de votre organisation pour terminer la vérification. <a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">En savoir plus</a>.`,
            warning: 'Après vérification, tous les membres Expensify de votre domaine recevront un e-mail indiquant que leur compte sera géré sous votre domaine.',
            codeFetchError: 'Impossible de récupérer le code de vérification',
            genericError: 'Nous n’avons pas pu vérifier votre domaine. Veuillez réessayer et contacter Concierge si le problème persiste.',
        },
        domainVerified: {
            title: 'Domaine vérifié',
            header: 'Wooo ! Votre domaine a été vérifié',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>Le domaine <strong>${domainName}</strong> a été vérifié avec succès et vous pouvez maintenant configurer SAML et d'autres fonctionnalités de sécurité.</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'Authentification unique SSO via SAML',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text><a href="${CONST.SAML_HELP_URL}">L’authentification unique SAML (SSO)</a> est une fonctionnalité de sécurité qui vous donne davantage de contrôle sur la façon dont les membres ayant une adresse e-mail <strong>${domainName}</strong> se connectent à Expensify. Pour l’activer, vous devez vous vérifier en tant qu’administrateur d’entreprise autorisé.</muted-text>`,
            fasterAndEasierLogin: 'Connexion plus rapide et plus simple',
            moreSecurityAndControl: 'Plus de sécurité et de contrôle',
            onePasswordForAnything: 'Un mot de passe pour tout',
        },
        goToDomain: 'Aller au domaine',
        samlLogin: {
            title: 'Connexion SAML',
            subtitle: `<muted-text>Configurer la connexion des membres avec la <a href="${CONST.SAML_HELP_URL}">connexion unique SAML (SSO)</a>.</muted-text>`,
            enableSamlLogin: 'Activer la connexion SAML',
            allowMembers: 'Autoriser les membres à se connecter avec SAML.',
            requireSamlLogin: 'Exiger la connexion SAML',
            anyMemberWillBeRequired: 'Tout membre connecté avec une autre méthode devra se réauthentifier en utilisant SAML.',
            enableError: 'Impossible de mettre à jour le paramètre d’activation SAML',
            requireError: "Impossible de mettre à jour le paramètre d'exigence SAML",
            disableSamlRequired: 'Désactiver SAML obligatoire',
            oktaWarningPrompt: 'Voulez-vous continuer ? Cela désactivera également Okta SCIM.',
            requireWithEmptyMetadataError: "Veuillez ajouter ci-dessous les métadonnées du fournisseur d'identité pour activer",
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>Désactivez <a href="${twoFactorAuthSettingsUrl}">forcer l’authentification à deux facteurs</a> pour activer la connexion SAML.</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'Détails de configuration SAML',
            subtitle: 'Utilisez ces informations pour configurer SAML.',
            identityProviderMetadata: 'Métadonnées du fournisseur d’identité',
            entityID: 'ID d’entité',
            nameIDFormat: 'Format d’ID de nom',
            loginUrl: 'URL de connexion',
            acsUrl: 'URL ACS (Assertion Consumer Service)',
            logoutUrl: 'URL de déconnexion',
            sloUrl: 'URL SLO (Single Logout)',
            serviceProviderMetaData: 'Métadonnées du fournisseur de services',
            oktaScimToken: 'Jeton SCIM Okta',
            revealToken: 'Afficher le jeton',
            fetchError: 'Impossible de récupérer les détails de la configuration SAML',
            setMetadataGenericError: 'Impossible de définir les métadonnées SAML',
        },
        accessRestricted: {
            headerTitle: 'Accès restreint',
            title: 'Vérification requise',
            description: (domainName: string) =>
                `<muted-text><centered-text>Veuillez vous vérifier en tant qu’administrateur d’entreprise autorisé pour <strong>${domainName}</strong> ou demander l’accès aux administrateurs existants.</centered-text></muted-text>`,
            requestAdminAccess: 'Demander l’accès administrateur',
            verifyYourself: 'Vérifiez-vous',
        },
        addDomain: {
            title: 'Ajouter un domaine',
            subtitle: 'Saisissez le nom du domaine privé auquel vous souhaitez accéder (par ex. expensify.com).',
            domainName: 'Nom de domaine',
            newDomain: 'Nouveau domaine',
            alreadyHaveAccessError: 'Ce domaine existe déjà dans votre compte.',
        },
        domainAlreadyExists: {
            headerTitle: 'Le domaine existe déjà',
            title: "Domaine déjà configuré. Demander l'accès ?",
            description: "Quelqu'un a déjà configuré ce domaine dans Expensify. Voulez-vous demander l'accès administrateur ?",
            requestAccess: "Demander l'accès administrateur",
        },
        domainAdded: {
            title: 'Domaine ajouté',
            description: 'Ensuite, vous devrez vérifier la propriété du domaine et ajuster vos paramètres de sécurité.',
            configure: 'Configurer',
        },
        enhancedSecurity: {
            title: 'Sécurité renforcée',
            subtitle: 'Obliger les membres de votre domaine à se connecter via l’authentification unique, restreindre la création d’espaces de travail, et plus encore.',
            enable: 'Activer',
        },
        domainAdmins: 'Administrateurs de domaine',
        admins: {
            title: 'Administrateurs',
            findAdmin: 'Trouver un administrateur',
            primaryContact: 'Contact principal',
            addPrimaryContact: 'Ajouter un contact principal',
            setPrimaryContactError: 'Impossible de définir le contact principal. Veuillez réessayer plus tard.',
            consolidatedDomainBilling: 'Facturation de domaine consolidée',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>Lorsque cette option est activée, le contact principal paiera pour tous les espaces de travail appartenant aux membres de <strong>${domainName}</strong> et recevra tous les reçus de facturation.</muted-text-label></comment>`,
            consolidatedDomainBillingError: 'La facturation de domaine consolidée n’a pas pu être modifiée. Veuillez réessayer plus tard.',
            addAdmin: 'Ajouter un administrateur',
            addAdminError: 'Impossible d’ajouter ce membre en tant qu’administrateur. Veuillez réessayer.',
            requests: 'Demandes',
            approveRequestError: 'Impossible d’approuver cette demande. Veuillez réessayer.',
            declineRequestError: 'Impossible de refuser cette demande. Veuillez réessayer.',
            revokeAdminAccess: 'Révoquer l’accès administrateur',
            cantRevokeAdminAccess: "Impossible de révoquer l'accès administrateur au contact technique",
            error: {
                removeAdmin: 'Impossible de supprimer cet utilisateur en tant qu’Administrateur. Veuillez réessayer.',
                removeDomain: 'Impossible de supprimer ce domaine. Veuillez réessayer.',
                removeDomainNameInvalid: 'Veuillez saisir votre nom de domaine pour le réinitialiser.',
            },
            resetDomain: 'Réinitialiser le domaine',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `Veuillez saisir <strong>${domainName}</strong> pour confirmer la réinitialisation du domaine.`,
            enterDomainName: 'Saisissez votre nom de domaine ici',
            resetDomainInfo: `Cette action est <strong>définitive</strong> et les données suivantes seront supprimées : <br/> <bullet-list><bullet-item>Connexions aux cartes d’entreprise et toutes les dépenses non encore déclarées associées à ces cartes</bullet-item><bullet-item>Paramètres SAML et de groupe</bullet-item><bullet-item>Données de voyage et accès à Expensify Travel</bullet-item></bullet-list> Tous les comptes, espaces de travail, rapports, dépenses et autres données resteront. <br/><br/>Remarque : Vous pouvez supprimer ce domaine de votre liste de domaines en retirant l’adresse e-mail associée de vos <a href="#">moyens de contact</a>.`,
        },
        domainMembers: 'Membres du domaine',
        members: {
            title: 'Membres',
            findMember: 'Trouver un membre',
            addMember: 'Ajouter un membre',
            allMembers: 'Tous les membres',
            email: 'Adresse e-mail',
            closeAccount: () => ({
                one: 'Fermer le compte',
                other: 'Fermer les comptes',
            }),
            closeAccountPrompt: 'Êtes-vous sûr(e) ? Cette action est définitive.',
            forceCloseAccount: () => ({one: 'Forcer la fermeture du compte', other: 'Forcer la fermeture des comptes'}),
            safeCloseAccount: () => ({
                one: 'Fermer le compte en toute sécurité',
                other: 'Fermer les comptes en toute sécurité',
            }),
            closeAccountInfo: () => ({
                one: 'Nous recommandons de fermer le compte en toute sécurité afin d’éviter de le fermer dans le cas où il y aurait : <bullet-list><bullet-item>Des validations en attente</bullet-item><bullet-item>Des remboursements actifs</bullet-item><bullet-item>Aucune autre méthode de connexion</bullet-item></bullet-list>Sinon, vous pouvez ignorer les précautions de sécurité ci-dessus et forcer la fermeture du compte sélectionné.',
                other: 'Nous recommandons de fermer les comptes en toute sécurité afin d’éviter de les fermer dans le cas où il y aurait : <bullet-list><bullet-item>Des validations en attente</bullet-item><bullet-item>Des remboursements actifs</bullet-item><bullet-item>Aucune autre méthode de connexion</bullet-item></bullet-list>Sinon, vous pouvez ignorer les précautions de sécurité ci-dessus et forcer la fermeture des comptes sélectionnés.',
            }),
            error: {
                removeMember: 'Impossible de supprimer cet utilisateur. Veuillez réessayer.',
                addMember: 'Impossible d’ajouter ce membre. Veuillez réessayer.',
                vacationDelegate: 'Impossible de définir cet utilisateur comme délégué de vacances. Veuillez réessayer.',
                moveMember: 'Impossible de déplacer ce membre. Veuillez réessayer.',
                moveMemberNotPolicyAdmin:
                    'Impossible de déplacer le membre vers le groupe de domaine. Vous devez être Administrateur de Politique pour la Politique Préférée définie sur le groupe de domaine vers lequel vous essayez de déplacer cet utilisateur.',
            },
            cannotSetVacationDelegateForMember: (email: string) =>
                `Vous ne pouvez pas définir un délégué de vacances pour ${email}, car cette personne est actuellement le délégué des membres suivants :`,
            reportSuspiciousActivityPrompt: (email: string) =>
                `Voulez-vous continuer ? Cela va verrouiller le compte de <strong>${email}</strong>. <br /><br /> Notre équipe examinera ensuite le compte et supprimera tout accès non autorisé. Pour retrouver l’accès, il faudra collaborer avec Concierge.`,
            reportSuspiciousActivityConfirmationPrompt:
                'Nous examinerons le compte pour vérifier qu’il est sûr de le déverrouiller et nous vous contacterons via Concierge si nous avons des questions.',
            emptyMembers: {title: 'Aucun membre dans ce groupe', subtitle: 'Ajoutez un membre ou essayez de modifier le filtre ci-dessus.'},
            moveToGroup: 'Déplacer vers le groupe',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: `Choisissez où déplacer ${count} membre.`,
                other: `Choisissez où déplacer ${count} membres.`,
            }),
            domainGroup: 'Groupe de domaines',
            chooseWhereToMoveName: ({name}: {name: string}) => `Choisissez où déplacer ${name}.`,
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) =>
                    `<muted-text>Vérifiez votre domaine pour mieux contrôler les membres de <strong>${domainName}</strong> dans Expensify.</muted-text>`,
                controlPolicyCreation: "Restreindre la création d'espaces de travail",
                enableSamlSso: 'Activer SAML SSO',
                enforce2FA: 'Imposer la 2FA',
            },
        },
        common: {
            settings: 'Paramètres',
            forceTwoFactorAuth: 'Imposer l’authentification à deux facteurs',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) =>
                `<muted-text>Veuillez désactiver <a href="${samlPageUrl}">SAML</a> pour imposer l’authentification à deux facteurs.</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>Exiger l’authentification à deux facteurs pour tous les membres de ce domaine. Les membres du domaine seront invités à configurer l’authentification à deux facteurs sur leur compte lorsqu’ils se connectent.</muted-text>`,
            forceTwoFactorAuthError: 'L’activation forcée de l’authentification à deux facteurs n’a pas pu être modifiée. Veuillez réessayer plus tard.',
            resetTwoFactorAuth: 'Réinitialiser l’authentification à deux facteurs',
            error: 'Impossible d\’enregistrer cette modification. Veuillez réessayer.',
            neverMind: 'Peu importe',
        },
        groups: {
            title: 'Groupes',
            memberCount: () => ({one: '1 membre', other: (count: number) => `${count} membres`}),
            defaultGroup: 'Groupe par défaut pour les nouveaux membres',
            defaultGroupPrompt: (currentName: string, newName: string) =>
                `Êtes-vous sûr de vouloir faire de ${newName} le groupe par défaut ? Les nouveaux membres seront invités à ce groupe au lieu du groupe par défaut précédent (${currentName}). `,
            makeDefault: 'Définir par défaut',
            createGroupError: 'Impossible de créer ce groupe. Veuillez réessayer.',
            permissions: 'Autorisations du groupe',
            createNewGroupButton: 'Nouveau groupe',
            createGroupSubmitButton: 'Créer le groupe',
            expensifyCardPreferredWorkspace: 'Espace de travail préféré pour la carte',
            expensifyCardPreferredWorkspaceDescription:
                'Toutes les transactions par Carte Expensify et carte d’entreprise seront créées dans l’Espace de travail préféré pour les cartes au lieu de l’Espace de travail préféré. L’activation de cette fonctionnalité remplacera le paramètre d’Espace de travail préféré pour les transactions par carte uniquement.',
            strictlyEnforceWorkspaceRules: 'Appliquer strictement les règles de l’espace de travail',
            strictlyEnforceWorkspaceRulesDescription:
                'Toutes les règles de l’espace de travail doivent être respectées avant de soumettre un rapport. Aucune exception manuelle n’est autorisée.',
            restrictExpenseWorkspaceCreation: 'Restreindre la création/suppression d’espaces de travail de dépenses',
            restrictExpenseWorkspaceCreationDescription:
                'Empêchez les membres de pouvoir créer un espace de travail de dépenses ou de se retirer d’un espace de travail de dépenses. Ceci est utile pour empêcher les gens d’utiliser Expensify afin de soumettre des rapports destinés à un usage hors de votre domaine, lorsqu’il est combiné à une application stricte des espaces de travail.',
            deleteGroup: 'Supprimer le groupe',
            deleteGroupDangerConfirmationModal: 'Supprimer le groupe',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) =>
                `Êtes-vous sûr ? Cela réaffectera tous les membres au groupe par défaut (${defaultGroupName}) et ne pourra pas être annulé.`,
            deleteGroupError: 'Impossible de supprimer ce groupe. Veuillez réessayer.',
            preferredWorkspace: 'Espace de travail préféré',
            preferredWorkspaceDescription: (enabled: boolean) =>
                `Tous les nouveaux rapports et dépenses seront créés dans ${enabled ? "l'espace de travail préféré sélectionné" : 'cet espace de travail'}.`,
            preferredWorkspaceSelectDescription: 'Toutes les nouvelles dépenses et tous les nouveaux rapports seront créés dans cet espace de travail.',
            noWorkspacesMessage: "Il n'y a aucun espace de travail sur ce domaine. Un espace de travail est requis pour activer cette restriction.",
            restrictDefaultLoginSelection: 'Restreindre la sélection de connexion par défaut',
            restrictDefaultLoginSelectionDescription:
                'Empêche les membres de modifier leur e-mail de connexion en dehors du domaine de leur entreprise afin d’éviter les restrictions de politique.',
            expensifyCardPreferredWorkspaceDisabledMessage:
                'Pour activer ce paramètre, commencez par activer un espace de travail préféré et configurer une Carte Expensify ou un flux de cartes de société sur votre domaine.',
            findGroup: 'Trouver un groupe',
        },
    },
    proactiveAppReview: {
        title: 'Vous appréciez le nouveau Expensify ?',
        description: 'Faites-le-nous savoir afin que nous puissions rendre votre expérience de gestion de notes de frais encore meilleure.',
        positiveButton: 'Oui !',
        negativeButton: 'Pas vraiment',
    },
    trialPaymentReminder: {
        title: "Anticipez l'échéance",
        subtitle: "N'attendez pas la dernière minute, ajoutez votre méthode de paiement dès aujourd'hui pour garantir un accès continu à vos dépenses sur Expensify.",
        trialEndsInDays: () => ({
            one: "La période d'essai se termine dans 1 jour",
            other: (pluralCount: number) => `La période d'essai se termine dans ${pluralCount} jours`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `La période d'essai se termine dans ${hours}h : ${minutes}m : ${seconds}s`,
        closeButton: 'Fermer',
        addPaymentCardButton: 'Ajouter une carte de paiement',
    },
    monthPickerPage: {month: 'Mois', selectMonth: 'Veuillez sélectionner un mois'},
    emailIssuePage: {
        title: 'Problème d’e-mail',
        intro: (login: string) => `Notre fournisseur d’e-mails a interrompu l’envoi vers <strong>${login}</strong> en raison de problèmes de distribution. Pour résoudre ce problème :`,
        confirmEmailTitle: 'Confirmez votre adresse e-mail',
        confirmEmailDescription: (login: string) =>
            `Assurez-vous que <strong>${login}</strong> est correctement orthographié et qu’il s’agit d’une véritable boîte de réception. Les alias comme « expenses@domain.com » doivent avoir leur propre boîte de réception fonctionnelle pour se connecter à Expensify.`,
        allowlistTitle: 'Ajouter expensify.com à la liste d’autorisation',
        allowlistDescription: `Ajoutez <strong>expensify.com</strong> à la liste d’autorisation de votre client de messagerie. Vous aurez peut-être besoin que l’équipe informatique ajuste les paramètres du serveur en suivant <a href="${CONST.SET_NOTIFICATION_LINK}">ces instructions</a>.`,
        getHelpFromConcierge: 'Obtenir de l’aide de Concierge',
        completedSteps: 'J’ai effectué les étapes ci-dessus',
        errorTitle: 'Une erreur s’est produite. Veuillez réessayer.',
        errorPrompt: "Il semble que quelque chose n'ait pas fonctionné. Veuillez réessayer. Si le problème persiste, veuillez contacter Concierge.",
    },
    bulkAction: {
        approvingTitle: 'Approbation des notes de frais...',
        submittingTitle: 'Soumission des notes de frais...',
        payingTitle: 'Marquage des notes de frais comme payées...',
        payingWithBankTitle: 'Paiement des notes de frais...',
        holdingTitle: 'Mise en attente des dépenses...',
        unholdingTitle: 'Suppression de la mise en attente des dépenses...',
        rejectingTitle: 'Rejet des dépenses...',
        deletingTitle: 'Suppression des notes de frais...',
        deletingExpensesTitle: 'Suppression des dépenses...',
        runningBody: 'Patientez quelques minutes, ou laissez Concierge vous envoyer un message lorsque ce sera terminé.',
        changingWorkspaceTitle: 'Déplacement des notes de frais...',
        sendFromConcierge: 'Envoyez-moi un message quand ce sera fait',
        conciergeTitle: 'Bien sûr !',
        conciergeBody: 'Concierge vous enverra un message lorsque ce sera terminé.',
        goToConcierge: 'Aller à Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Approuvé ${doneCount} sur ${count} note de frais`,
            other: `Approuvé ${doneCount} sur ${count} notes de frais`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Soumis ${doneCount} sur ${count} note de frais`,
            other: `Soumis ${doneCount} sur ${count} notes de frais`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Marqué ${doneCount} sur ${count} note de frais comme payé`,
            other: `Marqué ${doneCount} sur ${count} notes de frais comme payé`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Payé ${doneCount} note de frais sur ${count}`,
            other: `${doneCount} notes de frais payées sur ${count}`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Dépenses mises en attente pour ${doneCount} sur ${count} note de frais`,
            other: `Dépenses mises en attente pour ${doneCount} sur ${count} notes de frais`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Mise en attente supprimée pour ${doneCount} sur ${count} note de frais`,
            other: `Mise en attente supprimée pour ${doneCount} sur ${count} notes de frais`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Dépenses rejetées pour ${doneCount} sur ${count} note de frais`,
            other: `Dépenses rejetées pour ${doneCount} sur ${count} notes de frais`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Supprimé ${doneCount} sur ${count} note de frais`,
            other: `Supprimé ${doneCount} sur ${count} notes de frais`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Dépenses supprimées pour ${doneCount} sur ${count} note de frais`,
            other: `Dépenses supprimées pour ${doneCount} sur ${count} notes de frais`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Espace de travail modifié pour ${doneCount} sur ${count} note de frais`,
            other: `Espace de travail modifié pour ${doneCount} sur ${count} notes de frais`,
        }),
        noReportsTitle: 'Aucune note de frais correspondante',
        noReportsBody: 'Aucune des notes de frais que vous avez sélectionnées n’avait besoin de cette action.',
        viewFailedReports: 'Afficher les notes de frais',
        viewUnreportedExpenses: 'Afficher les dépenses non déclarées',
        failedTitle: 'Un problème est survenu',
        failedBody: 'Cette action n’a pas pu être démarrée. Veuillez réessayer plus tard.',
        notApprovedBody: ({count}: {count: number}) => ({
            one: "1 note de frais n'a pas pu être approuvée.",
            other: `${count} notes de frais n'ont pas pu être approuvées.`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: "1 note de frais n'a pas pu être soumise.",
            other: `${count} notes de frais n'ont pas pu être soumises.`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: "1 note de frais n'a pas pu être payée.",
            other: `${count} notes de frais n'ont pas pu être payées.`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: "1 note de frais n'a pas été payée via le compte bancaire, car elle n'est pas remboursable ou a un montant total nul ou inférieur à zéro. Vous pouvez la marquer comme payée manuellement si vous le préférez.",
            other: `${count} notes de frais n'ont pas été payées via le compte bancaire car elles sont soit non remboursables, soit d’un montant total nul ou inférieur à zéro. Vous pouvez les marquer comme payées manuellement si vous préférez.`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: "Les dépenses de 1 note de frais n'ont pas pu être mises en attente.",
            other: `Les dépenses de ${count} notes de frais n'ont pas pu être mises en attente.`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: "Les dépenses de 1 note de frais n'ont pas pu être retirées de l'attente.",
            other: `Les dépenses de ${count} notes de frais n'ont pas pu être retirées de l'attente.`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: "Les dépenses de 1 note de frais n'ont pas pu être rejetées.",
            other: `Les dépenses de ${count} notes de frais n'ont pas pu être rejetées.`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: "1 note de frais n'a pas pu être supprimée.",
            other: `${count} notes de frais n'ont pas pu être supprimées.`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: "Les dépenses de 1 note de frais n'ont pas pu être supprimées.",
            other: `Les dépenses de ${count} notes de frais n'ont pas pu être supprimées.`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: "1 note de frais n'a pas pu être déplacée.",
            other: `${count} notes de frais n'ont pas pu être déplacées.`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 note de frais n’a pas été payée, car le compte bancaire doit d’abord être configuré pour les remboursements globaux.',
            other: `${count} notes de frais n'ont pas été payées, car le compte bancaire doit d'abord être configuré pour les remboursements globaux.`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: "1 note de frais n'a pas été remboursée, car le compte bancaire du membre n'est pas encore configuré pour les remboursements internationaux.",
            other: `${count} notes de frais n'ont pas été payées, car les comptes bancaires des membres ne sont pas encore configurés pour les remboursements internationaux.`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: '1 note de frais n’a pas été payée car elle est réglée dans une autre devise. Payez-la depuis la note de frais pour confirmer le taux de change.',
            other: `${count} notes de frais n’ont pas été payées car elles sont réglées dans une autre devise. Payez chacune depuis la note de frais pour confirmer le taux de change.`,
        }),
    },
    earlyRenewal: {
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) => `Renouvelez votre abonnement pour une durée de 12 mois, du ${startDate} au ${endDate}.`,
        title: 'Renouvelez votre abonnement Expensify',
        subtitle: 'Une chose de moins à faire avant la nouvelle année.',
        confirmTitle: 'Confirmer le renouvellement',
        renew: 'Renouveler',
        incentivizedTitle: 'Renouvelez en avance et obtenez jusqu’à 2 mois offerts',
        incentivizedSubtitle: 'Obtenez une réduction sur votre abonnement annuel.',
        claim: 'Réclamation',
        offer: {
            heading: 'Choisissez votre remise',
            subtitle: 'Deux offres intéressantes parmi lesquelles choisir :',
            oneYear: 'Renouvelez pour 1 an, obtenez 1 mois gratuit',
            twoYears: 'Renouvelez pour 2 ans, obtenez 2 mois offerts',
            bestDeal: 'Meilleure offre',
            disclaimer: 'L’offre ci-dessus sera appliquée sous forme de remise de 9 % sur votre abonnement annuel. Les frais de dépassement ne sont pas inclus.',
            renewAndClaim: 'Renouveler et réclamer la remise',
            chooseOptionError: 'Veuillez choisir une option.',
        },
        adminTitle: 'Demandez à votre responsable de facturation de renouveler plus tôt',
        adminSubtitle: 'Ils peuvent obtenir jusqu’à 2 mois offerts avec votre abonnement annuel.',
        adminCTA: 'Relancer',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}, pourriez-vous renouveler notre abonnement Expensify en avance ? Nous pourrions obtenir jusqu’à 2 mois gratuits. Profitez-en ici : [page d’abonnement](${subscriptionURL})`,
        mobileRenewPrompt: 'Visitez Expensify dans votre navigateur web pour renouveler en avance.',
        mobileClaimPrompt: 'Visitez Expensify dans votre navigateur web pour bénéficier de votre réduction de renouvellement.',
    },
    bulkActionBar: {label: 'Actions groupées', clearSelection: 'Effacer la sélection', loadingSelection: 'Chargement de la sélection'},
    reportHistoryPage: {
        title: 'Historique de la note de frais',
        created: 'a créé la note de frais',
        submitted: 'a soumis',
        approved: 'a approuvé',
        paid: 'a payé',
        toSubmit: 'soumettre',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return 'soumettre automatiquement';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `soumettre automatiquement le ${eta} de chaque mois` : `soumettre automatiquement ${eta}`;
        },
        toApprove: 'approuver',
        toPay: 'payer',
        minutesAgo: (count: number) => `il y a ${count} min`,
        hoursAgo: (count: number) => `il y a ${count} h`,
        daysAgo: () => ({
            one: 'il y a 1 j',
            other: (count: number) => `il y a ${count} j`,
        }),
        offlineMessage: 'Vous êtes hors ligne. L’historique des notes de frais peut être obsolète.',
        toMarkAsDone: 'marquer comme terminé',
        receivedPayment: 'paiement reçu',
        markedAsManuallyExported: (label: string) => `a marqué cette note de frais comme exportée manuellement vers ${label}`,
    },
    connectionsPage: {
        title: 'Connexions',
        gmail: {
            title: 'Gmail',
            description: 'Récupérez automatiquement les reçus par e-mail directement depuis votre boîte de réception.',
            active: 'Actif',
            inactive: 'Inactif',
            notSyncedYet: 'Jamais synchronisé',
            notSynced: 'Non synchronisé',
            removeConnection: 'Supprimer la connexion',
            removeConnectionTitle: 'Supprimer la connexion Gmail',
            removeConnectionPrompt: (email: string) => `Voulez-vous vraiment arrêter d’importer des reçus pour ${email} ? Cette action est irréversible.`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: "Connexion à Gmail impossible en raison d'identifiants incorrects.",
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: 'Votre administrateur Google Workspace doit approuver Expensify.',
            },
        },
    },
    reimbursementIntentStep: {
        title: 'Comment veux-tu généralement payer ?',
        subtitle: 'Ne vous inquiétez pas, vous pourrez configurer les deux méthodes plus tard.',
        payViaExpensify: 'Payer via Expensify',
        payViaExpensifyDescription: 'Rapide, sécurisé et simple',
        payViaABAFile: 'Payer ailleurs via fichier ABA',
        payViaABAFileDescription: 'Pour les paiements manuels',
    },
    abaWithdrawalDetailsStep: {
        title: 'Quelles sont les informations de votre compte ?',
        bsbNumber: 'BSB',
        bankUserIdentificationNumber: 'Numéro d’identification d’utilisateur bancaire',
        companyName: 'Nom de l’entreprise',
        includeSelfBalancingTransaction: 'Inclure une transaction auto-équilibrée dans le fichier ABA',
        error: {
            bsbNumber: 'Veuillez saisir un BSB valide, comme 123-456',
            bankUserIdentificationNumber: 'Veuillez saisir un identifiant utilisateur bancaire valide comportant jusqu’à 6 chiffres',
        },
    },
};
export default translations;
