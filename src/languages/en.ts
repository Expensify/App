import startsWithVowel from '@libs/StringUtils/startsWithVowel';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import {CONST as COMMON_CONST, Str} from 'expensify-common';
import startCase from 'lodash/startCase';

import type {
    CompanyCardBalanceParams,
    ExportAgainModalDescriptionParams,
    ExportIntegrationSelectedParams,
    PaymentDetailsBadgeDateParams,
    PaymentDetailsBadgeEmailParams,
    PaymentDetailsPartialRefundParams,
} from './params';
import type {
    AllConnectionName,
    ConnectionName,
    Country,
    DelegateRole,
    OnboardingTask,
    OnyxInputOrEntry,
    OriginalMessageReportPreview,
    OriginalMessageSettlementAccountLocked,
    PersonalRulesModifiedFields,
    PolicyConnectionSyncStage,
    PolicyRulesModifiedFields,
    ReportAction,
    SageIntacctMappingName,
    ViolationDataType,
    ReportNextStepMessageParams,
} from './TranslationTypes';
import type {TranslationDeepObject} from './types';

type StateValue = {
    stateISO: string;
    stateName: string;
};

type States = Record<keyof typeof COMMON_CONST.STATES, StateValue>;

type AllCountries = Record<Country, string>;

const translations = {
    billPay: {
        billCreated: ({sender}: {sender: string}) => `created this bill on behalf of ${sender}`,
        billSubmitted: ({receiver}: {receiver: string}) => `sent this bill to ${receiver}`,
        invoiceCreated: ({sender}: {sender: string}) => `created this invoice on behalf of ${sender}`,
        invoiceSubmitted: ({receiver}: {receiver: string}) => `sent this invoice to ${receiver}`,
        paymentFailed: 'We couldn’t pay this bill. Please try again.',
        createBill: 'Create bill',
        vendorEmail: 'Vendor email',
        attachPDF: 'Attach PDF',
        replacePDF: 'Replace PDF',
        createFailed: 'We couldn’t create this bill. Please try again.',
    },
    bulkActionBar: {
        label: 'Bulk actions',
        clearSelection: 'Clear selection',
        loadingSelection: 'Loading selection',
    },
    earlyRenewal: {
        title: 'Renew your Expensify subscription',
        subtitle: 'One less thing to do before the new year.',
        confirmTitle: 'Confirm renewal',
        renew: 'Renew',
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) => `Renew your subscription for a 12-month term, from ${startDate} to ${endDate}.`,
        incentivizedTitle: 'Renew early, get up to 2 months free',
        incentivizedSubtitle: 'Claim a discount on your annual subscription.',
        claim: 'Claim',
        mobileRenewPrompt: 'Visit Expensify in your web browser to renew early.',
        mobileClaimPrompt: 'Visit Expensify in your web browser to claim your renewal discount.',
        offer: {
            heading: 'Choose your discount',
            subtitle: 'Two sweet deals for you to choose from:',
            oneYear: 'Renew for 1 year,\nget 1 month free',
            twoYears: 'Renew for 2 years,\nget 2 months free',
            bestDeal: 'Best deal',
            disclaimer: 'The offer above will be applied as a 9% discount to your annual subscription. Overage charges are not included.',
            renewAndClaim: 'Renew and claim discount',
            chooseOptionError: 'Please choose an option.',
        },
        adminTitle: 'Ask your billing owner to renew early',
        adminSubtitle: 'They can get up to 2 months free with your annual subscription.',
        adminCTA: 'Nudge',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}, could you renew our Expensify subscription early? We'd get up to 2 months free. Claim it here: [subscription page](${subscriptionURL})`,
    },
    common: {
        discard: 'Discard',
        durationDays: ({count}: {count: number}) => ({
            one: '1 day',
            other: `${count} days`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: '1 hour',
            other: `${count} hours`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: '1 minute',
            other: `${count} minutes`,
        }),
        // @context Used as a noun meaning a numerical total or quantity, not the verb “to count.”
        count: 'Count',
        cancel: 'Cancel',
        // @context Title shown in place of a chart when the device or browser can't render it.
        unableToDisplayChart: 'Unable to display chart',
        // @context Shown below "Unable to display chart". "WebGL" is a graphics technology name; keep it untranslated.
        webGLNotSupported: "Your browser doesn't support WebGL. Please enable it or switch browsers.",
        webAssemblyNotSupported: 'WebAssembly is unavailable in your browser. Try another browser to view charts.',
        // @context Shown below "Unable to display chart" when the chart renderer failed to load, e.g. after an app update while the page stayed open.
        chartFailedToLoad: 'The chart could not be loaded. Please refresh the page and try again.',
        // @context Labels the date and time through which a chart's data is current. dateTime is already localized.
        chartAsOf: ({dateTime}: {dateTime: string}) => `As of: ${dateTime}`,
        // @context Refers to closing or hiding a notification or message, not rejecting or ignoring something.
        dismiss: 'Dismiss',
        // @context Accessible name of the draggable edge between two table columns. "columnName" is the heading of the column to the left of the edge.
        resizeColumn: ({columnName}: {columnName: string}) => `Resize ${columnName} column`,
        // @context Accessible name of the draggable edge of a side panel, such as the right-hand panel.
        resizePanel: 'Resize panel',
        // @context Spoken by screen readers for the width of a table column or panel while its edge is resized.
        widthInPixels: ({width}: {width: number}) => `${width} pixels`,
        // @context Used on a button to continue an action or workflow, not the formal or procedural sense of “to proceed.”
        proceed: 'Proceed',
        unshare: 'Unshare',
        yes: 'Yes',
        no: 'No',
        approve: 'Approve',
        deny: 'Deny',
        dontChange: 'Don’t change',
        submitter: 'Submitter',
        // @context Universal confirmation button. Keep the UI-standard term “OK” unless the locale strongly prefers an alternative.
        ok: 'OK',
        notNow: 'Not now',
        noThanks: 'No thanks',
        learnMore: 'Learn more',
        buttonConfirm: 'Got it',
        name: 'Name',
        attachment: 'Attachment',
        attachments: 'Attachments',
        center: 'Center',
        resetMapToNorth: 'Reset map to north',
        from: 'From',
        to: 'To',
        in: 'In',
        optional: 'Optional',
        new: 'New',
        newFeature: 'New feature',
        beta: 'Beta',
        search: 'Search',
        reports: 'Reports',
        spend: 'Spend',
        insights: 'Insights',
        find: 'Find',
        searchWithThreeDots: 'Search...',
        next: 'Next',
        previous: 'Previous',
        previousExpense: 'Previous expense',
        nextExpense: 'Next expense',
        previousReport: 'Previous report',
        nextReport: 'Next report',
        previousMonth: 'Previous month',
        nextMonth: 'Next month',
        previousYear: 'Previous year',
        nextYear: 'Next year',
        // @context Navigation button that returns the user to the previous screen. Should be interpreted as a UI action label.
        goBack: 'Go back',
        create: 'Create',
        add: 'Add',
        resend: 'Resend',
        save: 'Save',
        select: 'Select',
        deselect: 'Deselect',
        // @context Menu or label title referring to the ability to select multiple items. Should be interpreted as a noun phrase, not a command.
        selectMultiple: 'Select multiple',
        saveChanges: 'Save changes',
        submit: 'Submit',
        submitAnyway: 'Submit anyway',
        approveAnyway: 'Approve anyway',
        markAsDone: 'Mark as done',
        markAsDoneAnyway: 'Mark as done anyway',
        // @context Status label meaning an item has already been sent or submitted (e.g., a form or report). Not the action “to submit.”
        submitted: 'Submitted',
        // @context Status label meaning an item has been marked as done (track-intent users). Not the action “to mark as done.”
        markedAsDoneStatus: 'Marked as done',
        rotate: 'Rotate',
        zoom: 'Zoom',
        password: 'Password',
        securityCode: 'Security code',
        digits: 'digits',
        twoFactorCode: 'Two-factor code',
        workspaces: 'Workspaces',
        home: 'Home',
        inbox: 'Inbox',
        yourReviewIsRequired: 'Your review is required',
        actionBadge: {
            submit: 'Submit',
            approve: 'Approve',
            pay: 'Pay',
            fix: 'Fix',
            task: 'Task',
            add: 'Add',
        },
        // @context Used in confirmation or result messages indicating that an action completed successfully, not the abstract noun “success.”
        success: 'Success',
        group: 'Group',
        profile: 'Profile',
        referral: 'Referral',
        payments: 'Payments',
        approvals: 'Approvals',
        wallet: 'Wallet',
        preferences: 'Preferences',
        view: 'View',
        viewReports: 'View reports',
        review: (amount?: string) => `Review${amount ? ` ${amount}` : ''}`,
        not: 'Not',
        signIn: 'Sign in',
        signInWithGoogle: 'Sign in with Google',
        signInWithApple: 'Sign in with Apple',
        signInWith: 'Sign in with',
        continue: 'Continue',
        tryAgain: 'Try again',
        firstName: 'First name',
        lastName: 'Last name',
        scanning: 'Scanning',
        analyzing: 'Analyzing...',
        thinking: 'Concierge is thinking...',
        // @context Generic status text shown in custom-agent DMs while the agent prepares a response.
        agentThinking: 'Thinking...',
        addCardTermsOfService: 'Expensify Terms of Service',
        perPerson: 'per person',
        // @context Hint under the Category field of a multi-night reservation expense, for example “3 nights • $232.42 per night”. nightlyRate is a formatted currency amount.
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `1 night • ${nightlyRate} per night`,
            other: `${count} nights • ${nightlyRate} per night`,
        }),
        phone: 'Phone',
        phoneNumber: 'Phone number',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: 'Email',
        and: 'and',
        or: 'or',
        details: 'Details',
        privacy: 'Privacy',
        privacyPolicy: 'Privacy Policy',
        hidden: 'Hidden',
        visible: 'Visible',
        delete: 'Delete',
        archive: 'Archive',
        // @context UI label indicating that an item is archived. Maintain capitalization consistency across similar status labels.
        archived: 'archived',
        contacts: 'Contacts',
        external: 'External',
        recents: 'Recents',
        close: 'Close',
        comment: 'Comment',
        download: 'Download',
        downloading: 'Downloading',
        // @context Indicates that a file is currently being uploaded (sent to the server), not downloaded.
        uploading: 'Uploading',
        // @context as a verb, not a noun
        pin: 'Pin',
        unPin: 'Unpin',
        back: 'Back',
        saveAndContinue: 'Save & continue',
        settings: 'Settings',
        termsOfService: 'Terms of Service',
        members: 'Members',
        merchants: 'Merchants',
        spenders: 'Spenders',
        invite: 'Invite',
        here: 'here',
        avatar: 'Avatar',
        date: 'Date',
        dob: 'Date of birth',
        currentYear: 'Current year',
        currentMonth: 'Current month',
        todayDateLabel: (date: string) => `${date}, today`,
        ssnLast4: 'Last 4 digits of SSN',
        ssnFull9: 'Full 9 digits of SSN',
        addressLine: (lineNumber: number) => `Address line ${lineNumber}`,
        personalAddress: 'Personal address',
        companyAddress: 'Company address',
        noPO: 'No PO boxes or mail-drop addresses, please.',
        city: 'City',
        state: 'State',
        streetAddress: 'Street address',
        stateOrProvince: 'State / Province',
        country: 'Country',
        zip: 'Zip code',
        zipPostCode: 'Zip / Postcode',
        whatThis: "What's this?",
        iAcceptThe: 'I accept the ',
        acceptTermsAndPrivacy: `I accept the <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify Terms of Service</a> and <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacy Policy</a>`,
        acceptTermsAndConditions: `I accept the <a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">terms and conditions</a>`,
        acceptTermsOfService: `I accept the <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify Terms of Service</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: "You can't export an empty report.",
            other: () => `You can't export empty reports.`,
        }),
        remove: 'Remove',
        admin: 'Admin',
        editor: 'Editor',
        owner: 'Owner',
        dateFormat: 'YYYY-MM-DD',
        calendarOpened: 'calendar opened',
        // @context Screen-reader live announcement suffix when an RHP/modal dialog opens, e.g. "App download links, dialog".
        dialogOpened: 'dialog',
        send: 'Send',
        na: 'N/A',
        noResultsFound: 'No results found',
        noResultsFoundSubtitle: 'No results. Please try adjusting your filters or search query',
        noResultsFoundMatching: (searchString: string) => `No results found matching "${searchString}"`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `Suggestions available for "${searchString}".` : 'Suggestions available.'),
        recentDestinations: 'Recent destinations',
        timePrefix: "It's",
        conjunctionFor: 'for',
        todayAt: 'Today at',
        tomorrowAt: 'Tomorrow at',
        yesterdayAt: 'Yesterday at',
        conjunctionAt: 'at',
        conjunctionTo: 'to',
        genericErrorMessage: 'Oops... something went wrong and your request could not be completed. Please try again later.',
        genericErrorMessageWithoutRetry: 'Oops... something went wrong and your request could not be completed.',
        percentage: 'Percentage',
        converted: 'Converted',
        off: 'Off',
        error: {
            invalidAmount: 'Invalid amount',
            acceptTerms: 'You must accept the Terms of Service to continue',
            phoneNumber: `Please enter a complete phone number\n(e.g. ${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER})`,
            fieldRequired: 'This field is required',
            requestModified: 'This request is being modified by another member',
            characterLimitExceedCounter: (length: number, limit: number) => `Character limit exceeded (${length}/${limit})`,
            dateInvalid: 'Please select a valid date',
            invalidDateShouldBeFuture: 'Please choose today or a future date',
            invalidTimeShouldBeFuture: 'Please choose a time at least one minute ahead',
            invalidCharacter: 'Invalid character',
            invalidField: (fieldName: string) => `Invalid ${fieldName}`,
            enterMerchant: 'Enter a merchant name',
            enterAmount: 'Enter an amount',
            missingMerchantName: 'Missing merchant name',
            missingAmount: 'Missing amount',
            missingDate: 'Missing date',
            enterDate: 'Enter a date',
            invalidTimeRange: 'Please enter a time using the 12-hour clock format (e.g., 2:30 PM)',
            pleaseCompleteForm: 'Please complete the form above to continue',
            pleaseSelectOne: 'Please select an option above',
            invalidRateError: 'Please enter a valid rate',
            lowRateError: "Rate can't be negative",
            email: 'Please enter a valid email address',
            login: 'An error occurred while logging in. Please try again.',
        },
        comma: 'comma',
        semicolon: 'semicolon',
        please: 'Please',
        // @context Call-to-action encouraging the user to reach out to support or the team. Should follow UI capitalization conventions.
        contactUs: 'contact us',
        pleaseEnterEmailOrPhoneNumber: 'Please enter an email or phone number',
        // @context Instruction prompting the user to correct multiple issues. Should use imperative form when translated.
        fixTheErrors: 'fix the errors',
        inTheFormBeforeContinuing: 'in the form before continuing',
        confirm: 'Confirm',
        reset: 'Reset',
        // @context Status or button indicating that an action or process has been completed. Should reflect completion.
        done: 'Done',
        more: 'More',
        other: 'Other',
        debitCard: 'Debit card',
        bankAccount: 'Bank account',
        personalBankAccount: 'Personal bank account',
        businessBankAccount: 'Business bank account',
        join: 'Join',
        leave: 'Leave',
        decline: 'Decline',
        reject: 'Reject',
        transferBalance: 'Transfer balance',
        // @context Instruction telling the user to input data manually. Refers to entering text or values in a field.
        enterManually: 'Enter it manually',
        message: 'Message',
        leaveThread: 'Leave thread',
        you: 'You',
        // @context Refers to the current user in the UI. Should follow capitalization rules for labels/pronouns in the target language.
        me: 'me',
        youAfterPreposition: 'you',
        your: 'your',
        conciergeHelp: 'Please reach out to Concierge for help.',
        youAppearToBeOffline: 'You appear to be offline.',
        thisFeatureRequiresInternet: 'This feature requires an active internet connection.',
        attachmentWillBeAvailableOnceBackOnline: 'Attachment will become available once back online.',
        errorOccurredWhileTryingToPlayVideo: 'An error occurred while trying to play this video.',
        areYouSure: 'Are you sure?',
        verify: 'Verify',
        yesContinue: 'Yes, continue',
        // @context Provides an example format for a website URL.
        websiteExample: 'e.g. https://www.expensify.com',
        // @context Provides an example format for a ZIP/postal code.
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `e.g. ${zipSampleFormat}` : ''),
        description: 'Description',
        title: 'Title',
        assignee: 'Assignee',
        with: 'with',
        shareCode: 'Share code',
        shareReport: 'Share report',
        reportShared: 'Report shared',
        share: 'Share',
        per: 'per',
        // @context Unit label for “mile.” Should be treated as a measurement unit and may require capitalization depending on locale conventions.
        mi: 'mile',
        km: 'kilometer',
        milesAbbreviated: 'mi',
        kilometersAbbreviated: 'km',
        copied: 'Copied!',
        someone: 'Someone',
        total: 'Total',
        edit: 'Edit',
        letsDoThis: `Let's do this!`,
        letsStart: `Let's start`,
        showMore: 'Show more',
        showLess: 'Show less',
        plusMore: ({count}: {count: number}) => `+${count} more`,
        merchant: 'Merchant',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Google ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `Search ${merchant} on Google`,
        change: 'Change',
        category: 'Category',
        amount: 'Amount',
        vendor: 'Vendor',
        report: 'Report',
        billable: 'Billable',
        nonBillable: 'Non-billable',
        tag: 'Tag',
        violations: 'Violations',
        receipt: 'Receipt',
        verified: 'Verified',
        replace: 'Replace',
        distance: 'Distance',
        mile: 'mile',
        // @context Plural measurement unit for “mile.” Maintain consistent capitalization with the singular form.
        miles: 'miles',
        kilometer: 'kilometer',
        kilometers: 'kilometers',
        commuter: 'commuter',
        recent: 'Recent',
        all: 'All',
        am: 'AM',
        pm: 'PM',
        // @context Acronym meaning “To Be Determined.” Should be translated or localized according to the target language's convention.
        tbd: 'TBD',
        selectCurrency: 'Select a currency',
        any: 'Any',
        anyCurrency: 'Any currency',
        selectSymbolOrCurrency: 'Select a symbol or currency',
        card: 'Card',
        mcc: 'MCC',
        categoryGLCode: 'Category GL code',
        whyDoWeAskForThis: 'Why do we ask for this?',
        required: 'Required',
        automatic: 'Automatic',
        showing: 'Showing',
        of: 'of',
        // @context Carousel pagination counter showing the current item's position out of the total (e.g. "3 of 50").
        currentOfTotal: ({current, total}: {current: number; total: number}) => `${current} of ${total}`,
        default: 'Default',
        update: 'Update',
        member: 'Member',
        auditor: 'Auditor',
        role: 'Role',
        roleCannotBeChanged: (workflowsLinkPage: string) => `Role can't be changed because this member is a <a href="${workflowsLinkPage}">payer</a> on this workspace.`,
        currency: 'Currency',
        groupCurrency: 'Group currency',
        rate: 'Rate',
        emptyLHN: {
            title: 'Woohoo! All caught up.',
            subtitleText1: 'Find a chat using the',
            subtitleText2: 'button above, or create something using the',
            subtitleText3: 'button below.',
            noUnreadChats: 'No unread chats',
            noTodos: 'No to-dos',
            caughtUp: "You're all caught up. Well done!",
            seeAllChats: 'See all chats',
        },
        businessName: 'Business name',
        clear: 'Clear',
        // @context Screen reader label of the button that clears a text field. fieldName is the field's label, such as "Date" or "Merchant".
        clearField: (fieldName: string) => `Clear ${fieldName}`,
        type: 'Type',
        reportName: 'Report name',
        action: 'Action',
        expenses: 'Expenses',
        totalSpend: 'Total spend',
        tax: 'Tax',
        shared: 'Shared',
        drafts: 'Drafts',
        // @context as a noun, not a verb
        draft: 'Draft',
        finished: 'Finished',
        upgrade: 'Upgrade',
        downgradeWorkspace: 'Downgrade workspace',
        companyID: 'Company ID',
        userID: 'User ID',
        tenantID: 'Tenant ID',
        environmentName: 'Environment name',
        clientID: 'Client ID',
        clientSecret: 'Client secret',
        disable: 'Disable',
        export: 'Export',
        initialValue: 'Initial value',
        // @context UI field indicating the current system date (e.g., “today’s date”). Not a label for selecting a date.
        currentDate: 'Current date',
        value: 'Value',
        downloadFailedTitle: 'Download failed',
        downloadFailedDescription: "Your download couldn't be completed. Please try again later.",
        filterLogs: 'Filter Logs',
        network: 'Network',
        reportID: 'Report ID',
        longReportID: 'Long Report ID',
        withdrawalID: 'Withdrawal ID',
        transactionID: 'Transaction ID',
        internationalReimbursementIDs: 'International reimbursement IDs',
        amountDebited: 'Amount debited',
        amountReimbursed: 'Amount reimbursed',
        withdrawalStatus: 'Withdrawal status',
        paidStatus: 'Paid status',
        bankAccounts: 'Bank accounts',
        chooseFile: 'Choose file',
        chooseFiles: 'Choose files',
        // @context Instruction for drag-and-drop upload area. Refers to dropping a file onto a designated zone, not “dropping” in a casual sense.
        dropTitle: 'Let it go',
        // @context Instruction for dropping one or more files into an upload area.
        dropMessage: 'Drop your file here',
        ignore: 'Ignore',
        enabled: 'Enabled',
        disabled: 'Disabled',
        // @context Action button for importing a file or data. Should use the verb form, not the noun form.
        import: 'Import',
        offlinePrompt: "You can't take this action right now.",
        // @context meaning "remaining to be paid, done, or dealt with", not "exceptionally good"
        outstanding: 'Outstanding',
        chats: 'Chats',
        tasks: 'Tasks',
        unread: 'Unread',
        sent: 'Sent',
        links: 'Links',
        // @context Used in date or calendar contexts to refer to a calendar day, not a duration (“daytime”).
        day: 'day',
        days: 'days',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} day`,
            other: (count: number) => `${formattedCount ?? count} days`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} hour`,
            other: (count: number) => `${formattedCount ?? count} hours`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} minute`,
            other: (count: number) => `${formattedCount ?? count} minutes`,
        }),
        rename: 'Rename',
        address: 'Address',
        dayAbbreviation: 'd',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: 's',
        skip: 'Skip',
        workEmail: 'Work email',
        destination: 'Destination',
        // @context Refers to a secondary or subordinate rate (e.g., mileage reimbursement). Should be localized consistently across accounting contexts.
        subrate: 'Subrate',
        perDiem: 'Per diem',
        validate: 'Validate',
        // @context Button label for downloading one or more expense reports as PDF. The count is the number of reports.
        downloadReport: () => ({
            one: 'Download report',
            other: 'Download reports',
        }),
        // @context Button label for downloading the receipts of one or more expenses as a zip. The count is the number of receipts.
        downloadReceipt: () => ({
            one: 'Download receipt',
            other: 'Download receipts',
        }),
        downloadAsCSV: 'Download as CSV',
        submitViaPDF: 'Submit via PDF',
        print: 'Print',
        help: 'Help',
        // @context Screen reader label of a button that collapses a section, a verb.
        collapse: 'Collapse',
        collapsed: 'Collapsed',
        expand: 'Expand',
        expanded: 'Expanded',
        expenseReport: 'Expense Report',
        // @context Rate as a noun, not a verb
        rateOutOfPolicy: 'Rate out of policy',
        leaveWorkspace: 'Leave workspace',
        leaveWorkspaceTitle: (workspaceName: string) => `Leave ${workspaceName}?`,
        leaveWorkspaceConfirmation: "If you leave this workspace, you won't be able to submit expenses to it.",
        leaveWorkspaceConfirmationAuditor: "If you leave this workspace, you won't be able to view its reports and settings.",
        leaveWorkspaceConfirmationAdmin: "If you leave this workspace, you won't be able to manage its settings.",
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) => `If you leave this workspace, you'll be replaced in the approval workflow by ${workspaceOwner}, the workspace owner.`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) =>
            `If you leave this workspace, you'll be replaced as the preferred exporter with ${workspaceOwner}, the workspace owner.`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) =>
            `If you leave this workspace, you'll be replaced as the technical contact with ${workspaceOwner}, the workspace owner.`,
        leaveWorkspaceReimburser: "You can't leave this workspace as the payer. Please set a new payer in Workflows > Payments, then try again.",
        leaveWorkspacesConfirmation: 'If you leave these workspaces:',
        leaveWorkspacesConsequenceMember: "You won't be able to submit expenses to them",
        leaveWorkspacesConsequenceAuditor: "You won't be able to view their reports and settings",
        leaveWorkspacesConsequenceAdmin: "You won't be able to manage their settings",
        leaveWorkspacesConsequenceApprover: 'The workspace owner will replace you in the approval workflow',
        leaveWorkspacesConsequenceExporter: 'The workspace owner will replace you as the preferred exporter',
        leaveWorkspacesConsequenceTechContact: 'The workspace owner will replace you as the technical contact',
        leaveWorkspacesFailed: "You can't leave workspaces you own or are set as the payer on. Please check these, and try again.",
        reimbursable: 'Reimbursable',
        nonReimbursable: 'Non-reimbursable',
        editYourProfile: 'Edit your profile',
        comments: 'Comments',
        sharedIn: 'Shared in',
        unreported: 'Unreported',
        invoice: 'Invoice',
        expense: 'Expense',
        chat: 'Chat',
        task: 'Task',
        trip: 'Trip',
        apply: 'Apply',
        status: 'Status',
        on: 'On',
        before: 'Before',
        after: 'After',
        range: 'Range',
        reschedule: 'Reschedule',
        general: 'General',
        workspacesTabTitle: 'Workspaces',
        headsUp: 'Heads up!',
        submitTo: 'Submit to',
        forwardTo: 'Forward to',
        exportsTo: 'Exports to',
        approvalLimit: 'Approval limit',
        overLimitForwardTo: 'Over limit forward to',
        merge: 'Merge',
        none: 'None',
        unstableInternetConnection: 'Unstable internet connection. Please check your network and try again.',
        enableGlobalReimbursements: 'Enable Global Reimbursements',
        corpayPayModalTitle: 'Pay report',
        corpayPayModalPrompt: 'This submitter has a non-USD bank account. Enable global reimbursements to pay the report, or ask them to add a USD bank account.',
        purchaseAmount: 'Purchase amount',
        convertedAmount: 'Converted amount',
        originalAmount: 'Original amount',
        frequency: 'Frequency',
        link: 'Link',
        pinned: 'Pinned',
        read: 'Read',
        copyToClipboard: 'Copy to clipboard',
        thisIsTakingLongerThanExpected: 'This is taking longer than expected...',
        domains: 'Domains',
        actionRequired: 'Action required',
        duplicate: 'Duplicate',
        duplicated: 'Duplicated',
        duplicateExpense: 'Duplicate expense',
        duplicateReport: 'Duplicate report',
        copyOfReportName: (reportName: string) => `Copy of ${reportName}`,
        exchangeRate: 'Exchange rate',
        reimbursableTotal: 'Reimbursable total',
        nonReimbursableTotal: 'Non-reimbursable total',
        opensInNewTab: 'Opens in a new tab',
        locked: 'Locked',
        month: 'Month',
        week: 'Week',
        year: 'Year',
        quarter: 'Quarter',
        restrictions: 'Restrictions',
        tagGLCode: 'Tag GL code',
        concierge: {
            subtitle: 'Your personal AI assistant',
            welcomeDescription: 'Concierge can answer questions, update expenses, and more.',
            viewChatHistory: 'View chat history',
            hideChatHistory: 'Hide chat history',
            askNewQuestion: 'Ask a new question',
            newChat: 'New chat',
            composerPlaceholders: {
                spendLastMonth: 'How much did I spend last month?',
                topExpenses: 'Show me my top expenses this month',
                spendDrivers: 'What drove my spend last quarter?',
                travelSpendChange: 'How did my travel spend change from last month?',
                topSpender: 'Who spent the most this month?',
                missingCategory: 'Which expenses are missing a category?',
                awaitingApproval: 'Which reports are waiting on my approval?',
                notReimbursed: "What haven't I been reimbursed for yet?",
                unsubmitted: 'Which of my expenses are still unsubmitted?',
                leftToPay: "What's left to pay this month?",
                createExpense: 'Create an expense for a $30 lunch',
                combineExpenses: 'Combine all my open expenses into one report',
                exportPdf: 'Export my last report to PDF',
                exportCsv: 'Give me a CSV of my expenses over $50',
            },
        },
        vacationDelegate: 'Vacation delegate',
        expensifyLogo: 'Expensify logo',
        approver: 'Approver',
        goToConcierge: 'Go to Concierge',
        allSet: 'All Set!',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `enter digit ${digitIndex} of ${totalDigits}`,
        apiKey: 'API key',
    },
    socials: {
        podcast: 'Follow us on Podcast',
        twitter: 'Follow us on Twitter',
        instagram: 'Follow us on Instagram',
        facebook: 'Follow us on Facebook',
        linkedin: 'Follow us on LinkedIn',
    },
    concierge: {
        hasAnAnswer: 'Concierge has an answer!',
        collapseReasoning: 'Collapse reasoning',
        expandReasoning: 'Expand reasoning',
        enableNotifications: {
            prompt: 'Want to be notified when Concierge responds?',
            cta: 'Notify',
        },
        feedback: {
            prompt: 'Was this helpful?',
            useful: 'Useful response',
            notUseful: 'Not useful response',
            thanks: 'Thanks for the feedback!',
        },
    },
    supportalNoAccess: {
        title: 'Not so fast',
        descriptionWithCommand: (command?: string) =>
            `You are not authorized to take this action when support logged in (command: ${command ?? ''}). If you think that Success should be able to take this action, please start a conversation in Slack.`,
    },
    lockedAccount: {
        title: 'Locked Account',
        description: "You're not allowed to complete this action as this account has been locked. Please reach out to concierge@expensify.com for next steps",
    },
    location: {
        useCurrent: 'Use current location',
        notFound: 'We were unable to find your location. Please try again or enter an address manually.',
        permissionDenied: "It looks like you've denied access to your location.",
        please: 'Please',
        allowPermission: 'allow location access in settings',
        tryAgain: 'and try again.',
    },
    contact: {
        importContacts: 'Import contacts',
        importContactsTitle: 'Import your contacts',
        importContactsText: 'Import contacts from your phone so your favorite people are always a tap away.',
        importContactsExplanation: 'so your favorite people are always a tap away.',
        importContactsNativeText: 'Just one more step! Give us the green light to import your contacts.',
    },
    anonymousReportFooter: {
        logoTagline: 'Join the discussion.',
    },
    attachmentPicker: {
        cameraPermissionRequired: 'Camera access',
        expensifyDoesNotHaveAccessToCamera: "Expensify can't take photos without access to your camera. Tap settings to update permissions.",
        attachmentError: 'Attachment error',
        errorWhileSelectingAttachment: 'An error occurred while selecting an attachment. Please try again.',
        errorWhileSelectingCorruptedAttachment: 'An error occurred while selecting a corrupted attachment. Please try another file.',
        errorWhileConvertingImage: "We couldn't process this image. Please try again, or upload the photo in a different format.",
        takePhoto: 'Take photo',
        retake: 'Retake',
        usePhoto: 'Use photo',
        capturedPhotoPreview: 'Photo preview',
        photoTakenAnnouncement: 'Photo taken. Choose Retake or Use photo.',
        chooseFromGallery: 'Choose from gallery',
        chooseDocument: 'Choose file',
        attachmentTooLarge: 'Attachment is too large',
        sizeExceeded: 'Attachment size is larger than 24 MB limit',
        sizeExceededWithLimit: (maxUploadSizeInMB: number) => `Attachment size is larger than ${maxUploadSizeInMB} MB limit`,
        attachmentTooSmall: 'Attachment is too small',
        sizeNotMet: 'Attachment size must be greater than 240 bytes',
        wrongFileType: 'Invalid file type',
        notAllowedExtension: 'This file type is not allowed. Please try a different file type.',
        folderNotAllowedMessage: 'Uploading a folder is not allowed. Please try a different file.',
        protectedPDFNotSupported: 'Password-protected PDF is not supported',
        attachmentImageResized: 'This image has been resized for previewing. Download for full resolution.',
        attachmentImageTooLarge: 'This image is too large to preview before uploading.',
        imageDimensionsTooLarge: 'Image dimensions are too large to process. Please use a smaller image.',
        tooManyFiles: (fileLimit: number) => `You can only upload up to ${fileLimit} files at a time.`,
        fileAlreadyAdded: 'A file with the same name is already added.',
        sizeExceededWithValue: (maxUploadSizeInMB: number) => `Files exceeds ${maxUploadSizeInMB} MB. Please try again.`,
        someFilesCantBeUploaded: "Some files can't be uploaded",
        sizeLimitExceeded: (maxUploadSizeInMB: number) => `Files must be under ${maxUploadSizeInMB} MB. Any larger files won't be uploaded.`,
        maxFileLimitExceeded: "You can upload up to 30 receipts at a time. Any extras won't be uploaded.",
        unsupportedFileType: (fileType: string) => `${fileType} files aren't supported. Only supported file types will be uploaded.`,
        learnMoreAboutSupportedFiles: 'Learn more about supported formats.',
        passwordProtected: "Password-protected PDFs aren't supported. Only supported files will be uploaded.",
    },
    dropzone: {
        addAttachments: 'Add attachments',
        addReceipt: 'Add receipt',
        scanReceipts: 'Scan receipts',
        replaceReceipt: 'Replace receipt',
    },
    filePicker: {
        fileError: 'File error',
        errorWhileSelectingFile: 'An error occurred while selecting an file. Please try again.',
    },
    connectionComplete: {
        title: 'Connection complete',
        supportingText: 'You can close this window and head back to the Expensify app.',
    },
    avatarCropModal: {
        title: 'Edit photo',
        description: 'Drag, zoom, and rotate your image however you like.',
    },
    composer: {
        noExtensionFoundForMimeType: 'No extension found for mime type',
        problemGettingImageYouPasted: 'There was a problem getting the image you pasted',
        commentExceededMaxLength: (formattedMaxLength: string) => `The maximum comment length is ${formattedMaxLength} characters.`,
        taskTitleExceededMaxLength: (formattedMaxLength: string) => `The maximum task title length is ${formattedMaxLength} characters.`,
    },
    deeplinkWrapper: {
        launching: 'Launching Expensify',
        expired: 'Your session has expired.',
        signIn: 'Please sign in again.',
        notValid: 'Invalid link.',
        sessionMismatch: "The link you clicked isn't valid for your current session.",
        switchAccount: {
            title: 'Switch accounts?',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) => `You're signed in as ${currentEmail}. This action will sign you in as ${newEmail} instead.`,
            confirm: 'Switch accounts',
            staySignedIn: "Don't switch accounts",
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: 'Review transaction',
            pleaseReview: 'Please review this transaction',
            requiresYourReview: 'An Expensify Card transaction requires your review.',
            transactionDetails: 'Transaction details',
            attemptedTransaction: 'Attempted transaction',
            deny: 'Deny',
            approve: 'Approve',
            denyTransaction: 'Deny transaction',
            transactionDenied: 'Transaction denied',
            transactionApproved: 'Transaction approved!',
            areYouSureToDeny: 'Are you sure? The transaction will be denied if you close this screen.',
            youCanTryAgainAtMerchantOrReachOut:
                "You can try again at the merchant. If you didn't attempt this transaction, <concierge-link>reach out to Concierge</concierge-link> to report potential fraud.",
            youNeedToTryAgainAtMerchant: "This transaction was not verified, so we denied it. You'll need to try again at the merchant.",
            goBackToTheMerchant: 'Return to the merchant site to continue the transaction.',
            transactionFailed: 'Transaction failed',
            transactionCouldNotBeCompleted: 'Your transaction could not be completed. Please try again at the merchant.',
            transactionCouldNotBeCompletedReachOut:
                "Your transaction could not be completed. If you didn't attempt this transaction, <concierge-link>reach out to Concierge</concierge-link> to report potential fraud.",
            reviewFailed: 'Review failed',
            alreadyReviewedSubtitle:
                'You already reviewed this transaction. Please check your <transaction-history-link>transaction history</transaction-history-link> or contact <concierge-link>Concierge</concierge-link> to report any issues.',
        },
        fraudReview: {
            doYouRecognizeTransaction: 'Do you recognize this transaction?',
            weDeclinedSuspiciousTransaction: 'We declined a suspicious transaction on your Expensify Card. Please review the details and let us know if you recognize it.',
            unrecognizedButton: "No, it wasn't me",
            recognizedButton: 'Yes, I do',
            tryAgain: 'Try again',
            giveItAnotherTry: 'Give it another try',
            thankYouForConfirming: 'Thank you for confirming the transaction was yours. Please try again at the merchant.',
            ifYouCloseWeWillFreezeCard: "If you close this screen, we'll have to freeze your card. You'll need to unfreeze it to use it again.",
            frozenCard: 'Frozen card',
            yourCardHasBeenFrozen: 'Your card has been frozen',
            weFrozeYourCard:
                "We've frozen your card to prevent further charges. Please reach out to <concierge-link>Concierge</concierge-link> if you're concerned your card has been compromised.",
            terminateCard: 'Terminate card',
            ifYouDoNotReviewWeWillTerminateCard: "If you do not review this transaction, we'll terminate your card, and you'll need to request a replacement.",
            cardTerminated: 'Card terminated',
            yourCardHasBeenTerminated: 'Your card has been terminated',
            weTerminatedYourCard:
                "We've terminated your card to keep your account safe. You can request a replacement anytime, or <concierge-link>reach out to Concierge</concierge-link> if you think this was fraud.",
            goToCardDetails: 'Go to card details',
        },
        unsupportedDevice: {
            unsupportedDevice: 'Unsupported device',
            pleaseDownloadMobileApp: `This action is not supported on your device. Please download the Expensify app from the <a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a> or <a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Google Play Store</a> and try again.`,
            pleaseUseWebApp: `This action is not supported on your device. Please use the <a href="${CONST.NEW_EXPENSIFY_URL}">Expensify web app</a> and try again.`,
        },
        biometricsTest: {
            biometricsTest: 'Biometrics test',
            authenticationSuccessful: 'Authentication successful',
            successfullyAuthenticatedUsing: (authType?: string) => `You’ve successfully authenticated using ${authType}.`,
            troubleshootBiometricsStatus: ({status}: {status?: string}) => `Biometrics (${status})`,
            statusNeverRegistered: 'Never registered',
            statusNotRegistered: 'Not registered',
            statusRegisteredOtherDevice: () => ({one: 'Another device registered', other: 'Other devices registered'}),
            statusRegisteredThisDevice: 'Registered',
            yourAttemptWasUnsuccessful: 'Your authentication attempt was unsuccessful.',
            youCouldNotBeAuthenticated: 'You couldn’t be authenticated',
            areYouSureToReject: 'Are you sure? The authentication attempt will be rejected if you close this screen.',
            rejectAuthentication: 'Reject authentication',
            test: 'Test',
            biometricsAuthentication: 'Biometric authentication',
            authType: {
                unknown: 'Unknown',
                none: 'None',
                credentials: 'Credentials',
                biometrics: 'Biometrics',
                faceId: 'Face ID',
                touchId: 'Touch ID',
                opticId: 'Optic ID',
                passkey: 'Passkey',
            },
        },
        pleaseEnableInSystemSettings: {
            start: 'Please enable face/fingerprint verification or set a device passcode in your ',
            link: 'system settings',
            end: '.',
        },
        oops: 'Oops, something went wrong',
        verificationFailed: 'Verification failed',
        looksLikeYouRanOutOfTime: 'Looks like you ran out of time! Please try again at the merchant.',
        youRanOutOfTime: 'You ran out of time',
        letsVerifyItsYou: 'Let’s verify it’s you',
        nowLetsAuthenticateYou: "Now, let's authenticate you...",
        letsAuthenticateYou: "Let's authenticate you...",
        verifyYourself: {
            biometrics: 'Verify yourself with your face or fingerprint',
            passkeys: 'Verify yourself with a passkey',
        },
        enableQuickVerification: {
            biometrics: 'Enable quick, secure verification using your face or fingerprint. No passwords or codes required.',
            passkeys: 'Enable quick, secure verification using a passkey. No passwords or codes required.',
        },
        revoke: {
            revoke: 'Revoke',
            title: 'Face/fingerprint & passkeys',
            explanation:
                'Face/fingerprint or passkey verification are enabled on one or more devices. Revoking access will require a security code for the next verification on that device.',
            confirmationPrompt: "Are you sure? You'll need a security code for the next verification on that device.",
            confirmationPromptThisDevice: "Are you sure? You'll need a security code for the next verification on this device.",
            confirmationPromptMultiple: "Are you sure? You'll need a security code for the next verification on those devices.",
            confirmationPromptAll: "Are you sure? You'll need a security code for the next verification on any device.",
            cta: 'Revoke access',
            ctaAll: 'Revoke all',
            noDevices: "You don't have any devices registered for face/fingerprint or passkey verification. If you register any, you will be able to revoke that access here.",
            dismiss: 'Got it',
            error: 'Request failed. Try again later.',
            thisDevice: 'This device',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: `${displayCount} other device`,
                    other: `${displayCount} other devices`,
                };
            },
        },
        setPin: {
            didNotShipCard: "We didn't ship your card. Please try again.",
        },
        revealPin: {
            couldNotReveal: "We couldn't reveal your PIN. Please try again.",
        },
        changePin: {
            didNotChange: "We didn't change your PIN. Please try again.",
        },
        addToWallet: {
            failedHeader: "Couldn't add card",
            failedTitle: "We couldn't add your card to your wallet",
            failedSubtitle: "Something went wrong while adding the card. If it's already in your wallet, you can use it there.",
        },
        revealCardDetail: {
            couldNotReveal: "We couldn't reveal your card details. Please try again.",
        },
    },
    validateCodeModal: {
        successfulSignInTitle: Str.dedent(`
            Abracadabra,
            you're signed in!
        `),
        successfulSignInDescription: 'Head back to your original tab to continue.',
        title: "Here's your security code",
        description: Str.dedent(`
            Please enter the code from the device
            where it was originally requested
        `),
        doNotShare: Str.dedent(`
            Do not share your code with anyone.
            Expensify will never ask you for it!
        `),
        or: ', or',
        signInHere: 'just sign in here',
        expiredCodeTitle: 'Security code expired',
        expiredCodeDescription: 'Go back to the original device and request a new code',
        successfulNewCodeRequest: 'Code requested. Please check your device.',
        tfaRequiredTitle: Str.dedent(`
            Two-factor authentication
            required
        `),
        tfaRequiredDescription: Str.dedent(`
            Please enter the two-factor authentication code
            where you're trying to sign in.
        `),
        requestOneHere: 'request one here.',
    },
    moneyRequestConfirmationList: {
        paidBy: 'Paid by',
        whatsItFor: "What's it for?",
    },
    selectionList: {
        nameEmailOrPhoneNumber: 'Name, email, or phone number',
        findMember: 'Find a member',
        searchForSomeone: 'Search for someone',
        userSelected: (username: string) => `${username} selected`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: 'Submit an expense, refer your team',
            subtitleText: "Want your team to use Expensify, too? Just submit an expense to them and we'll take care of the rest.",
        },
    },
    videoChatButtonAndMenu: {
        tooltip: 'Book a call',
    },
    hello: 'Hello',
    phoneCountryCode: '1',
    welcomeText: {
        getStarted: 'Get started below.',
        anotherLoginPageIsOpen: 'Another login page is open.',
        anotherLoginPageIsOpenExplanation: "You've opened the login page in a separate tab. Please log in from that tab.",
        welcome: 'Welcome!',
        welcomeWithoutExclamation: 'Welcome',
        phrase2: "Money talks. And now that chat and payments are in one place, it's also easy.",
        phrase3: 'Your payments get to you as fast as you can get your point across.',
        enterPassword: 'Please enter your password',
        welcomeNewFace: (login: string) => `${login}, it's always great to see a new face around here!`,
        welcomeEnterSecurityCode: (login: string) => `Please enter the security code sent to ${login}. It should arrive within a minute or two.`,
    },
    login: {
        hero: {
            header: 'Travel and expense, at the speed of chat',
            body: 'Welcome to the next generation of Expensify, where your travel and expenses move faster with the help of contextual, realtime chat.',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: 'Continue logging in with single sign-on:',
        orContinueWithSecurityCode: 'You can also sign in with a security code',
        useSingleSignOn: 'Use single sign-on',
        useSecurityCode: 'Use security code',
        launching: 'Launching...',
        oneMoment: "One moment while we redirect you to your company's single sign-on portal.",
    },
    reportActionCompose: {
        dropToUpload: 'Drop to upload',
        sendAttachment: 'Send attachment',
        addAttachment: 'Add attachment',
        writeSomething: 'Write something...',
        blockedFromConcierge: 'Communication is barred',
        askConciergeToUpdate: 'Try "Update an expense"...',
        askConciergeToCorrect: 'Try "Correct an expense"...',
        askConciergeForHelp: 'Ask Concierge AI for help...',
        fileUploadFailed: 'Upload failed. File is not supported.',
        localTime: (user: string, time: string) => `It's ${time} for ${user}`,
        edited: '(edited)',
        emoji: 'Emoji',
        collapse: 'Collapse',
        expand: 'Expand',
    },
    reportActionContextMenu: {
        copyMessage: 'Copy message',
        copied: 'Copied!',
        copyLink: 'Copy link',
        copyURLToClipboard: 'Copy URL to clipboard',
        copyEmailToClipboard: 'Copy email to clipboard',
        markAsUnread: 'Mark as unread',
        markAsRead: 'Mark as read',
        editAction: (action: OnyxInputOrEntry<ReportAction>) => `Edit ${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? 'expense' : 'comment'}`,
        deleteAction: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'comment';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Delete ${type}`;
        },
        deleteConfirmation: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'comment';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Are you sure you want to delete this ${type}?${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? ' All expenses in this report will become unreported.' : ''}`;
        },
        onlyVisible: 'Only visible to',
        explain: 'Explain',
        explainMessage: 'Please explain this to me.',
        replyInThread: 'Reply in thread',
        joinThread: 'Join thread',
        leaveThread: 'Leave thread',
        copyOnyxData: 'Copy Onyx data',
        viewAgentZeroTrace: 'View AgentZero trace',
        flagAsOffensive: 'Flag as offensive',
        menu: 'Menu',
    },
    emojiReactions: {
        addReactionTooltip: 'Add reaction',
        reactedWith: 'reacted with',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName: string, reportDetailsLink: string) =>
            `You missed the party in <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>, there's nothing to see here.`,
        beginningOfChatHistoryDomainRoom: (domainRoom: string) =>
            `This chat is with all Expensify members on the <strong>${domainRoom}</strong> domain. Use it to chat with colleagues, share tips, and ask questions.`,
        beginningOfChatHistoryAdminRoom: (workspaceName: string) => `This chat is with <strong>${workspaceName}</strong> admin. Use it to chat about workspace setup and more.`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName: string) => `This chat is with everyone in <strong>${workspaceName}</strong>. Use it for the most important announcements.`,
        beginningOfChatHistoryUserRoom: (reportName: string, reportDetailsLink: string) =>
            `This chat room is for anything <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong> related.`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer: string, invoiceReceiver: string) =>
            `This chat is for invoices between <strong>${invoicePayer}</strong> and <strong>${invoiceReceiver}</strong>. Use the + button to send an invoice.`,
        beginningOfChatHistory: (users: string) => `This chat is with ${users}.`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName: string, submitterDisplayName: string) =>
            `This is where <strong>${submitterDisplayName}</strong> will submit expenses to <strong>${workspaceName}</strong>. Just use the + button.`,
        beginningOfChatHistoryPolicyExpenseChatTrack: "This is where you'll track expenses.",
        beginningOfChatHistorySelfDM: 'This is your personal space. Use it for notes, tasks, drafts, and reminders.',
        beginningOfChatHistorySystemDM: "Welcome! Let's get you set up.",
        chatWithAccountManager: 'Chat with your account manager here',
        askMeAnything: 'Ask me anything!',
        sayHello: 'Say hello!',
        yourSpace: 'Your space',
        welcomeToRoom: (roomName: string) => `Welcome to ${roomName}!`,
        usePlusButton: (additionalText: string) => ` Use the + button to ${additionalText} an expense.`,
        askConcierge: 'Concierge can answer questions, update expenses, and more.',
        conciergeSupport: 'Your personal AI agent',
        create: 'create',
        iouTypes: {
            pay: 'pay',
            split: 'split',
            submit: 'submit',
            track: 'track',
            invoice: 'invoice',
        },
    },
    adminOnlyCanPost: 'Only admins can send messages in this room.',
    readOnlyConversation: 'This conversation is read-only.',
    reportAction: {
        asCopilot: 'as copilot for',
        assistedBy: (agentName: string) => `assisted by ${agentName}`,
        humanSupportAgent: 'a human support agent',
        viaExpensifySupport: 'via Expensify Support',
        harvestCreatedExpenseReport: (reportUrl: string, reportName: string) =>
            `created this report to hold all expenses from <a href="${reportUrl}">${reportName}</a> that couldn't be submitted on your chosen frequency`,
        createdReportForUnapprovedTransactions: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `created this report for any held expenses from deleted report #${reportID}`
                : `created this report for any held expenses from <a href="${reportUrl}">${reportName}</a>`,
        createdReportForPartialApproval: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `created this report for expenses left for review from deleted report #${reportID}`
                : `created this report for expenses left for review from <a href="${reportUrl}">${reportName}</a>`,
    },
    mentionSuggestions: {
        hereAlternateText: 'Notify everyone in this conversation',
    },
    newMessages: 'New messages',
    latestMessages: 'Latest messages',
    youHaveBeenBanned: "Note: You've been banned from chatting in this channel.",
    reportTypingIndicator: {
        isTyping: 'is typing...',
        areTyping: 'are typing...',
        multipleMembers: 'Multiple members',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: 'This chat room has been archived.',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}: {displayName: string}) => `This chat is no longer active because ${displayName} closed their account.`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}: {displayName: string; oldDisplayName: string}) =>
            `This chat is no longer active because ${oldDisplayName} has merged their account with ${displayName}.`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}: {displayName: string; policyName: string; shouldUseYou?: boolean}) =>
            shouldUseYou
                ? `This chat is no longer active because <strong>you</strong> are no longer a member of the ${policyName} workspace.`
                : `This chat is no longer active because ${displayName} is no longer a member of the ${policyName} workspace.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}: {policyName: string}) => `This chat is no longer active because ${policyName} is no longer an active workspace.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}: {policyName: string}) => `This chat is no longer active because ${policyName} is an archived workspace.`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}: {policyName: string}) =>
            `This chat is no longer active because ${policyName} is no longer an active workspace.`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: 'This booking is archived.',
    },
    writeCapabilityPage: {
        label: 'Who can post',
        writeCapability: {
            all: 'All members',
            admins: 'Admins only',
        },
    },
    supportalSwitcher: {
        title: 'Supportal into another account',
        navigationLabel: 'Supportal',
        emailLabel: 'Email address',
        reasonLabel: 'Support login reason',
        reasonHint: 'No recent tickets found for this account.',
        login: 'Log in',
    },
    sidebarScreen: {
        buttonFind: 'Find something...',
        buttonMySettings: 'My settings',
        fabNewChat: 'Start chat',
        fabScanReceiptExplained: 'Scan receipt',
        chatPinned: 'Chat pinned',
        draftedMessage: 'Drafted message',
        listOfChatMessages: 'List of chat messages',
        listOfChats: 'List of chats',
        saveTheWorld: 'Save the world',
        tooltip: 'Get started here!',
    },
    homePage: {
        toDos: 'To-dos',
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `Good morning, ${name}.` : 'Good morning.'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `Good afternoon, ${name}.` : 'Good afternoon.'),
            goodEvening: ({name}: {name?: string}) => (name ? `Good evening, ${name}.` : 'Good evening.'),
            inputPlaceholder: 'Ask Concierge to analyze your expenses or get support',
            inputPlaceholderMobile: 'Ask Concierge anything',
        },
        timeSensitiveSection: {
            title: 'Time sensitive',
            ctaFix: 'Fix',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `Fix ${feedName} company card connection` : 'Fix company card connection'),
                defaultSubtitle: 'Workspace',
                subtitle: ({policyName}: {policyName: string}) => policyName,
            },
            fixPersonalCardConnection: {
                title: ({cardName}: {cardName?: string}) => (cardName ? `Fix ${cardName} personal card connection` : 'Fix personal card connection'),
                subtitle: 'Wallet',
            },
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `Fix ${integrationName} connection`,
                defaultSubtitle: 'Workspace',
                subtitle: ({policyName}: {policyName: string}) => policyName,
            },
            addShippingAddress: {
                title: 'We need your shipping address',
                subtitle: 'Provide an address to receive your Expensify Card.',
                cta: 'Add',
            },
            addVirtualCardPersonalDetails: {
                title: 'Add your details to view and start using your Expensify Card.',
                subtitle: 'Expensify Card',
                cta: 'Add',
            },
            addPaymentCard: {
                title: 'Add a payment card to keep using Expensify',
                subtitle: 'Account > Subscription',
                cta: 'Add',
            },
            addBankAccount: {
                // @context Home reminder shown to a payment recipient when a reimbursement is waiting for them to add a personal deposit account.
                title: 'Add a bank account to get reimbursed',
            },
            addDepositAccount: {
                // @context Home reminder shown to a member of a workspace that can reimburse them, prompting them to add a personal deposit account.
                title: 'Add a bank account to receive payments',
            },
            activateCard: {
                title: 'Activate your Expensify Card',
                subtitle: 'Validate your card and start spending.',
                cta: 'Activate',
            },
            confirmDigitalWalletAddition: {
                subtitle: 'Expensify Card',
            },
            reviewCardFraud: {
                title: 'Review potential fraud on your Expensify Card',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `Review ${amount} in potential fraud at ${merchant}`,
                subtitle: 'Expensify Card',
                cta: 'Review',
            },
            addHomeAddress: {
                title: 'Add your home address for distance tracking',
                subtitle: 'Account',
                cta: 'Add',
            },
            fixFailedBilling: {
                title: "We couldn't bill your card on file",
                subtitle: 'Subscription',
            },
            emailDeliveryFailure: {
                title: "We can't send you email notifications",
                subtitle: 'Account',
            },
            payOverdueInvoice: {
                dueSoonTitle: ({date}: {date: string}) => `Pay your invoice by ${date} to avoid service interruption`,
                overdueTitle: 'Your payment is past due, please pay your invoice',
                cta: 'Review',
            },
            renewSubscription: {
                title: 'Turn on auto-renew to keep your current pricing',
                subtitle: ({date}: {date: string}) => `Subscription ends ${date}`,
                cta: 'Manage',
            },
            unlockBankAccount: {
                workspaceTitle: 'Your business bank account has been locked',
                personalTitle: 'Your bank account has been locked',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: 'Wallet',
            },
            enterSignerInfo: {
                title: 'Signer info needed',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Bank account ${bankAccountLastFour}`,
            },
            verifyWiseBankAccount: {
                title: 'Verify bank account',
                directDebitTitle: 'Authorize direct debit',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Bank account ending ${bankAccountLastFour}`,
            },
            upgradeNetSuiteConnection: {
                title: 'Upgrade your NetSuite connection',
            },
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: 'Free trial: 1 day left!',
                other: `Free trial: ${count} days left!`,
            }),
            offer50Body: 'Get 50% off your first year',
            offer25Body: 'Get 25% off your first year',
            addCardBody: 'Add a payment card',
            ctaClaim: 'Claim',
            ctaAdd: 'Add card',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `Time remaining: ${formattedTime}`,
            timeRemainingDays: () => ({
                one: 'Time remaining: 1 day',
                other: (pluralCount: number) => `Time remaining: ${pluralCount} days`,
            }),
        },
        yourSpend: {
            title: 'Your spend',
            awaitingApproval: 'Awaiting approval',
            repaidLast30Days: 'Repaid last 30 days',
        },
        seeMore: ({count}: {count: number}) => `See ${count} more`,
        forYouSection: {
            reviewExpenses: ({count}: {count: number}) => ({
                one: 'Review 1 expense',
                other: `Review ${count} expenses`,
            }),
            submit: ({count}: {count: number}) => ({
                one: 'Submit 1 report',
                other: `Submit ${count} reports`,
            }),
            approve: ({count}: {count: number}) => ({
                one: 'Approve 1 report',
                other: `Approve ${count} reports`,
            }),
            pay: ({count}: {count: number}) => ({
                one: 'Pay 1 report',
                other: `Pay ${count} reports`,
            }),
            export: ({count}: {count: number}) => ({
                one: 'Export 1 report',
                other: `Export ${count} reports`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: 'Review 1 domain admin request',
                other: `Review ${count} domain admin requests`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: 'Approve 1 account merge request',
                other: `Approve ${count} account merge requests`,
            }),
            begin: 'Begin',
            reportSubmitted: 'Report submitted',
            reportMarkedAsDone: 'Report marked as done',
            reportApproved: 'Report approved',
            reportPaid: 'Report paid',
            reportExported: 'Report exported',
            allDone: 'All done!',
            allReportsSubmitted: "You've completed all your submit to-dos, nice work.",
            allReportsMarkedAsDone: "You've marked all your reports as done, nice work.",
            allReportsApproved: "You've completed all your approval to-dos, nice work.",
            allReportsPaid: "You've completed all your payment to-dos, nice work.",
            allReportsExported: "You've completed all your export to-dos, nice work.",
            emptyStateMessages: {
                thumbsUpStarsTitle: "You're done!",
                thumbsUpStarsDescription: 'Thumbs up to you, stay tuned for more tasks.',
                smallRocketTitle: 'All caught up',
                smallRocketDescription: 'Upcoming to-dos will launch here.',
                cowboyHatTitle: "You're done!",
                cowboyHatDescription: 'All tasks are wrangled, keep an eye out for more.',
                trophy1Title: 'Nothing to show',
                trophy1Description: 'You did it! Keep an eye out for more to-dos.',
                palmTreeTitle: 'All caught up',
                palmTreeDescription: 'Time to relax but stay tuned for future tasks.',
                fishbowlBlueTitle: "You're done!",
                fishbowlBlueDescription: "We'll bubble up future tasks here.",
                targetTitle: 'All caught up',
                targetDescription: 'Way to stay on target. Check back for more tasks!',
                chairTitle: 'Nothing to show',
                chairDescription: "Go relax, we'll list upcoming to-dos here.",
                broomTitle: "You're done!",
                broomDescription: 'Tasks are clean, though stay tuned for more to-dos.',
                houseTitle: 'All caught up',
                houseDescription: 'This is your home base for upcoming to-dos.',
                conciergeBotTitle: 'Nothing to show',
                conciergeBotDescription: 'Beep boop beep boop, check back for more tasks!',
                checkboxTextTitle: 'All caught up',
                checkboxTextDescription: 'Check off your upcoming to-dos here.',
                flashTitle: "You're done!",
                flashDescription: "We'll zap your future tasks here.",
                sunglassesTitle: 'Nothing to show',
                sunglassesDescription: "Time to chill, though stay tuned for what's next!",
                f1FlagsTitle: 'All caught up',
                f1FlagsDescription: "You've finished all outstanding to-dos.",
            },
        },
        recentlyAddedSection: {
            title: 'Recently added',
            viewAll: 'View all expenses',
            emptyStateTitle: 'No recent expenses',
            emptyStateMessage: 'Create one or drag a receipt here',
        },
        gettingStartedSection: {
            title: 'Getting started',
            begin: 'Begin',
            done: 'Done',
            createWorkspace: 'Create a workspace',
            createWorkspaceSubText: 'Workspace ready for setup',
            connectAccounting: ({integrationName}: {integrationName: string}) => `Connect to ${integrationName}`,
            connectAccountingDefault: 'Connect to accounting',
            connectAccountingSubText: 'Sync your chart of accounts and more',
            customizeCategories: 'Customize accounting categories',
            customizeCategoriesSubText: 'Add your chart of accounts',
            inviteAccountant: 'Invite your accountant',
            inviteAccountantSubText: 'Speed up month-end accounting',
            linkCompanyCards: 'Link company cards',
            linkCompanyCardsSubText: 'Import expenses automatically',
            issueExpensifyCards: 'Issue Expensify cards',
            issueExpensifyCardsSubtitle: 'Customize controls and streamline spending',
            setupTravel: 'Setup travel',
            setupTravelSubText: 'Configure travel specific rules',
            configureApprovals: 'Configure approval workflow',
            configureApprovalsSubText: 'Define report approvals',
            setupRules: 'Set up spend rules',
            customizeSpendCategories: 'Customize spend categories',
            customizeSpendCategoriesSubText: 'Organize and classify expenses',
            customizeExpenseCategories: 'Customize your expense categories',
            customizeExpenseCategoriesSubText: 'Add your company’s categories to code your expenses',
            addFirstReceipt: 'Add your first receipt',
            addFirstReceiptSubText: 'Scan or manually enter a receipt',
            linkPersonalCard: 'Link personal card',
            linkPersonalCardSubText: 'Import expenses automatically',
            addName: 'Add your name',
            addNameSubText: 'Help your teammates recognize you in Expensify.',
            downloadApp: 'Download the app',
            downloadAppSubText: 'Scan receipts, submit expenses, and approve reports on the go.',
            setupRulesSubText: 'Require receipts, flag high spend, and more',
            needHelp: 'Need help?',
            talkToConcierge: 'Talk to Concierge',
            talkToAccountExecutive: 'Talk to your account executive',
            forGuidedSetup: 'for guided setup.',
        },
        upcomingTravel: 'Upcoming travel',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `Flight to ${destination}`,
            trainTo: ({destination}: {destination: string}) => `Train to ${destination}`,
            hotelIn: ({destination}: {destination: string}) => `Hotel in ${destination}`,
            carRentalIn: ({destination}: {destination: string}) => `Car rental in ${destination}`,
            inOneWeek: 'In 1 week',
            inDays: () => ({
                one: 'In 1 day',
                other: (count: number) => `In ${count} days`,
            }),
            today: 'Today',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount: string) => `${amount} per expense`,
            flaggedExpenses: ({formattedCount}: {count: number; formattedCount: string}) => ({one: `On ${formattedCount} expense`, other: `On ${formattedCount} expenses`}),
            violationCount: ({formattedCount}: {count: number; formattedCount: string}) => ({one: `${formattedCount} violation`, other: `${formattedCount} violations`}),
            timeToSubmit: (time: string) => `${time} to submit`,
            timeToApprove: (time: string) => `${time} to approve`,
            timeToPay: (time: string) => `${time} to pay`,
            vsPreviousPeriod: (change: string) => `${change} vs previous period`,
        },
        generatingAIInsights: 'Generating AI Insights...',
        generatingAIInsightsSubtitle: "This shouldn't take more than a minute",
        readingChart: (chartTitle: string) => `Reading ${chartTitle}`,
        comparingWithYourAverage: 'Comparing with your average',
        lookingForAnythingUnusual: 'Looking for anything unusual',
        writingYourInsights: 'Writing your insights',
        tagLevel: (level: string) => `Tag level ${level}`,
        tagLevelLabel: 'Tag level',
        chartEmptyState: {
            noExpenses: 'No expenses',
            noTaggedExpenses: 'No tagged expenses',
            noSubmittedReports: 'No submitted reports',
            noApprovedReports: 'No approved reports',
            noPaidReports: 'No paid reports',
            noViolations: 'No violations',
            noApprovedViolations: 'No approved violations',
            tryDifferentDateOrWorkspace: 'Try a different date or workspace.',
            tryDifferentDate: 'Try a different date.',
            noExpensesBrokeRule: 'No expenses broke a rule.',
            noApprovedExpensesBrokeRule: 'No one approved expenses that broke a rule.',
        },
        parent: 'Parent',
        shareOfTotal: 'Share of total (%)',
        viewOnSpend: 'View on Spend',
        copyChartImage: 'Copy as image',
        chartImageCopied: 'Image copied',
        copyChartImageError: 'Couldn’t copy the image. Please try again.',
        explain: 'Explain',
        explainChartPrompt: (chartTitle: string) => `Explain the data in ${chartTitle}.`,
        // @context Screen reader label of a chart's Explain button. chartTitle is the chart's name, such as "Spend over time".
        explainChart: (chartTitle: string) => `Explain ${chartTitle}`,
        // @context Screen reader label of a chart's three-dots menu button. chartTitle is the chart's name, such as "Top merchants".
        moreForChart: (chartTitle: string) => `More options for ${chartTitle}`,
        viewDetails: 'View details',
        viewAll: 'View all',
        topExpenses: 'Top expenses',
        flaggedExpenses: 'Flagged expenses',
        noFlaggedExpensesInRange: 'No flagged expenses in this range',
        editRule: 'Edit rule',
        summary: {
            shareOfDay: (percentage: string) => `${percentage} of the day's spend`,
            shareOfWeek: (percentage: string) => `${percentage} of the week's spend`,
            shareOfMonth: (percentage: string) => `${percentage} of the month's spend`,
            shareOfQuarter: (percentage: string) => `${percentage} of the quarter's spend`,
            shareOfYear: (percentage: string) => `${percentage} of the year's spend`,
            averageDay: 'Average day',
            averageWeek: 'Average week',
            averageMonth: 'Average month',
            averageQuarter: 'Average quarter',
            // @context Gray chip shown when spend is within a few percent of its average, followed by "with average".
            inLine: 'In line',
            // @context Text after the gray "In line" chip, completing "In line with average".
            withAverage: 'with average',
            // @context Text after a red chip with a percentage, e.g. "↑ 30.7% above average".
            aboveAverage: 'above average',
            // @context Text after a green chip with a percentage, e.g. "↓ 12.4% below average".
            belowAverage: 'below average',
            // @context Chip shown when spend is 1,000% or more above its average, followed by "average".
            farAbove: 'Far above',
            // @context Chip shown when spend is 1,000% or more below its average, followed by "average".
            farBelow: 'Far below',
            // @context Text after the "Far above" or "Far below" chip, completing "Far above average". A noun, not an adjective.
            average: 'average',
            flaggedExpenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
                one: (count: number) => `${formattedCount ?? count} flagged expense`,
                other: (count: number) => `${formattedCount ?? count} flagged expenses`,
            }),
            violationRate: (percentage: string) => `${percentage} violation rate`,
        },
        recentHistory: {
            title: 'Recent history',
            dayAverageFor: (count: number, item: string) => `${count}-day average for ${item}`,
            weekAverageFor: (count: number, item: string) => `${count}-week average for ${item}`,
            monthAverageFor: (count: number, item: string) => `${count}-month average for ${item}`,
            quarterAverageFor: (count: number, item: string) => `${count}-quarter average for ${item}`,
        },
        biggestChanges: 'Biggest changes',
        noSpenderData: 'No spender data for this period.',
        topSubmitters: 'Top submitters',
        noViolationData: 'No violation data for this period.',
        noSubmittersWithHistory: 'No submitters with 3 months of activity.',
        noApproversWithHistory: 'No approvers with 3 months of activity.',
        violationTypes: 'Violation types',
        compliance: 'Compliance',
        violationsOverTime: 'Violations over time',
        topViolations: 'Top violations',
        violationsBySubmitter: 'Violations by submitter',
        violationsByApprover: 'Violations by approver',
        // @context Column header for each group's portion of the total, as a percentage. A noun, not the verb "to share".
        share: 'Share',
        efficiency: 'Efficiency',
        workflowEfficiency: 'Workflow efficiency',
        averageProcessingTime: 'Average processing time',
        // @context Title of a chart that ranks submitters by how long they take to submit reports. A duration label ("time taken to submit"), not "it's time to submit".
        longestToSubmit: 'Time to submit',
        // @context Title of a chart that ranks approvers by how long they take to approve reports. A duration label ("time taken to approve"), not "it's time to approve".
        slowestToApprove: 'Time to approve',
        // @context Title of a chart that ranks payers by how long they take to pay reports. A duration label ("time taken to pay"), not "it's time to pay".
        mostTimeToPay: 'Time to pay',
        sortOrder: {
            slowest: 'Slowest',
            fastest: 'Fastest',
        },
        fullyAutomated: {
            title: 'Fully automated',
            submitted: 'Every report in this range was submitted by rules or an AI agent.',
            approved: 'Every report in this range was approved by rules or an AI agent.',
            paid: 'Every report in this range was paid automatically.',
        },
        averageDays: 'Average days',
        runningTotal: 'Running total',
        futureExpensesNotShown: (amount: string) => `Not shown: ${amount} in future expenses.`,
        violationsTrackedFrom: (date: string) => `Violations are tracked from ${date}.`,
        violationStage: {
            label: 'Violations by',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: 'Submitters',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: 'Approvers',
            chartTitle: (title: string, stage: string) => `${title} (${stage})`,
        },
        handledBy: {
            title: "Who's doing the work",
            stageLabel: 'Stage',
            stage: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Approve',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Submit',
            },
            // @context Column header naming who or what finished a workflow stage: people, an AI agent or rules.
            sourceColumn: 'Source',
            averageTimeColumn: 'Average time',
            averageHoursColumn: 'Average hours',
            source: {
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.PEOPLE]: 'Members',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT]: 'Agents',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.RULES]: 'Rules',
            },
            agentSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Set up a custom agent to approve reports in minutes, not days.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: "Set up a custom agent to submit reports as soon as they're ready.",
            },
            ruleSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Create rules to streamline your approval workflow automatically.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Create rules to streamline your submission workflow automatically.',
            },
            setUp: 'Set up',
            create: 'Create',
            lessThanHours: (formattedHours: string) => `<${formattedHours} hours`,
            lessThanDays: (formattedDays: string) => `<${formattedDays} days`,
        },
        exclude: {
            title: 'Exclude',
            titleWithCount: (count: number) => `Exclude (${count})`,
            subtitle: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: "Choose spenders to exclude. Totals on other graphs don't change.",
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: "Choose merchants to exclude. Totals on other graphs don't change.",
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: "Choose categories to exclude. Totals on other graphs don't change.",
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: "Choose tags to exclude. Totals on other graphs don't change.",
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: "Choose submitters to exclude. Totals on other graphs don't change.",
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: "Choose approvers to exclude. Totals on other graphs don't change.",
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: "Choose payers to exclude. Totals on other graphs don't change.",
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: "Choose violation types to exclude. Totals on other graphs don't change.",
            },
            excluding: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: ({count}: {count: number}) => ({one: 'Excluding 1 spender', other: `Excluding ${count} spenders`}),
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: ({count}: {count: number}) => ({one: 'Excluding 1 merchant', other: `Excluding ${count} merchants`}),
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: ({count}: {count: number}) => ({one: 'Excluding 1 category', other: `Excluding ${count} categories`}),
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: ({count}: {count: number}) => ({one: 'Excluding 1 tag', other: `Excluding ${count} tags`}),
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: ({count}: {count: number}) => ({one: 'Excluding 1 submitter', other: `Excluding ${count} submitters`}),
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: ({count}: {count: number}) => ({one: 'Excluding 1 approver', other: `Excluding ${count} approvers`}),
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: ({count}: {count: number}) => ({one: 'Excluding 1 payer', other: `Excluding ${count} payers`}),
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: ({count}: {count: number}) => ({one: 'Excluding 1 violation type', other: `Excluding ${count} violation types`}),
            },
            allExcluded: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'All spenders are excluded',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'All merchants are excluded',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'All categories are excluded',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'All tags are excluded',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'All submitters are excluded',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'All approvers are excluded',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'All payers are excluded',
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: 'All violation types are excluded',
            },
            removeAnExclusion: 'Remove an exclusion to see them here.',
            editExclusions: 'Edit exclusions',
        },
        compare: {
            label: 'Compare',
            previousPeriod: 'Previous period',
            average: 'Average',
            dailyAverage: 'Daily average',
            weeklyAverage: 'Weekly average',
            monthlyAverage: 'Monthly average',
            quarterlyAverage: 'Quarterly average',
            yearlyAverage: 'Yearly average',
            allSpenderAverage: 'All-spender average',
            allMerchantAverage: 'All-merchant average',
            allCategoryAverage: 'All-category average',
            tagAverage: 'Tag average',
            allViolationAverage: 'All-violation average',
            allApproverAverage: 'All-approver average',
            allPayerAverage: 'All-payer average',
            allStageAverage: 'All-stage average',
            averageValue: (amount: string) => `${amount} avg`,
            versusPreviousPeriod: (date: string) => `${date} vs previous period`,
            versusAverage: (date: string) => `${date} vs average`,
            dailyAverageValue: (amount: string) => `${amount} daily avg`,
            weeklyAverageValue: (amount: string) => `${amount} weekly avg`,
            monthlyAverageValue: (amount: string) => `${amount} monthly avg`,
            quarterlyAverageValue: (amount: string) => `${amount} quarterly avg`,
            yearlyAverageValue: (amount: string) => `${amount} yearly avg`,
            dayLabel: (day?: number) => (day === undefined ? 'Day' : `Day ${day}`),
            weekLabel: (week?: number) => (week === undefined ? 'Week' : `Week ${week}`),
            monthLabel: (month?: number) => (month === undefined ? 'Month' : `Month ${month}`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? 'Quarter' : `Quarter ${quarter}`),
            yearLabel: (year?: number) => (year === undefined ? 'Year' : `Year ${year}`),
            noChange: 'No change',
            percentChange: '% change',
            increase: (percentage: string) => `Up ${percentage}`,
            decrease: (percentage: string) => `Down ${percentage}`,
        },
        emptyState: {
            title: 'Nothing to show',
            subtitle: 'Try adjusting your criteria above',
        },
        noExpensesState: {
            title: 'See where your money goes',
            subtitle: 'Once you have expenses, you’ll find spending trends, top merchants, and more.',
        },
        upsellState: {
            title: 'Upgrade to Control for more insights',
            subtitle: 'Track expense policy compliance trends and flag repeat offenders.',
            button: 'Upgrade to Control',
        },
    },
    allSettingsScreen: {
        subscription: 'Subscription',
        domains: 'Domains',
    },
    tabSelector: {
        chat: 'Chat',
        room: 'Room',
        distance: 'Distance',
        manual: 'Manual',
        scan: 'Scan',
        map: 'Map',
        gps: 'GPS',
        odometer: 'Odometer',
    },
    spreadsheet: {
        upload: 'Upload a spreadsheet',
        import: 'Import spreadsheet',
        dragAndDrop: '<muted-link>Drag and drop your spreadsheet here, or choose a file below. Supported formats: .csv, .txt, .xls, and .xlsx.</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>Drag and drop your spreadsheet here, or choose a file below. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Learn more</a> about supported file formats.</muted-link>`,
        chooseSpreadsheet: '<muted-link>Select a spreadsheet file to import. Supported formats: .csv, .txt, .xls, and .xlsx.</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>Select a spreadsheet file to import. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Learn more</a> about supported file formats.</muted-link>`,
        dragAndDropTransactions:
            '<muted-link>Drag and drop your spreadsheet or bank statement here, or choose a file below. Supported formats: .csv, .txt, .xls, .xlsx, .ofx, and .qfx.</muted-link>',
        chooseSpreadsheetTransactions: '<muted-link>Select a spreadsheet or bank statement file to import. Supported formats: .csv, .txt, .xls, .xlsx, .ofx, and .qfx.</muted-link>',
        fileContainsHeader: 'File contains column headers',
        column: (name: string) => `Column ${name}`,
        fieldNotMapped: (fieldName: string) => `Oops! A required field ("${fieldName}") hasn't been mapped. Please review and try again.`,
        singleFieldMultipleColumns: (fieldName: string) => `Oops! You've mapped a single field ("${fieldName}") to multiple columns. Please review and try again.`,
        emptyMappedField: (fieldName: string) => `Oops! The field ("${fieldName}") contains one or more empty values. Please review and try again.`,
        invalidApprovalLimit: 'Approval limits must be valid amounts for the workspace currency.',
        invalidOverAmount: 'Over amounts must be valid amounts for the workspace currency.',
        approverColumn: (position: number) => `Approver ${position}`,
        approverApprovalTypeColumn: (position: number) => `Approver ${position} approval type`,
        approverLimitColumn: (position: number) => `Approver ${position} over amount`,
        approversOutOfOrder: (rowNumber: number) => `Oops! Row ${rowNumber} is missing an approver. Please list approvers in order, starting with Approver 1, and try again.`,
        approverRepeated: (rowNumber: number) => `Oops! Row ${rowNumber} lists the same approver more than once. Please review and try again.`,
        invalidApprovalType: (rowNumber: number) => `Oops! Row ${rowNumber} has an approval type that isn't "Always" or "Over limit". Please review and try again.`,
        firstApproverOverLimit: (rowNumber: number) => `Oops! Row ${rowNumber} sets Approver 1 to "Over limit", but every report goes to Approver 1. Please review and try again.`,
        approvalLimitMismatch: `There's a mismatch between the approval type and over amount for these approvers. "Over limit" approvers need an over amount, and "Always" approvers can't have one. Please fix it and try again. <a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">Learn more</a>.`,
        decreasingApprovalLimits: (rowNumber: number) =>
            `Oops! Row ${rowNumber} has an "Over limit" approver with a lower over amount than the "Over limit" approver right before them. Please review and try again.`,
        fieldValueTooLong: (fieldName: string, limit: number) => `Oops! The field ("${fieldName}") contains one or more values longer than ${limit} characters. Please review and try again.`,
        importSuccessfulTitle: 'Import successful',
        importCategoriesNoneAddedOrUpdated: 'No categories have been added or updated.',
        importCategoriesAdded: ({count}: {count: number}) => ({
            one: '1 category has been added.',
            other: `${count} categories have been added.`,
        }),
        importCategoriesUpdated: ({count}: {count: number}) => ({
            one: '1 category has been updated.',
            other: `${count} categories have been updated.`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} ${added === 1 ? 'category' : 'categories'} added, ${updated} ${updated === 1 ? 'category' : 'categories'} updated.`,
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 transaction has been added.',
            other: `${count} transactions have been added.`,
        }),
        importCompanyCardTransactionsPendingMessage: 'New cards and transactions may take some time to appear, please hang tight.',
        importMembersNoneAddedOrUpdated: 'No members have been added or updated.',
        importMembersAdded: ({count}: {count: number}) => ({
            one: '1 member has been added.',
            other: `${count} members have been added.`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: '1 member has been updated.',
            other: `${count} members have been updated.`,
        }),
        importMembersAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} ${added === 1 ? 'member' : 'members'} added, ${updated} ${updated === 1 ? 'member' : 'members'} updated.`,
        importMembersRolePermissionWarning: "You don't have permission to assign some member roles. Any affected new members were invited as members.",
        importTagsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 tag has been added.',
            other: `${count} tags have been added.`,
        }),
        importMultiLevelTagsSuccessfulDescription: 'Multi-level tags have been added.',
        importPerDiemRatesSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 per diem rate has been added.',
            other: `${count} per diem rates have been added.`,
        }),
        importMerchantRulesSuccessfulDescription: ({count, duplicates = 0}: {count: number; duplicates?: number}) => {
            if (count === 0) {
                return duplicates > 0 ? 'No merchant rules have been added, since they all already exist.' : 'No merchant rules have been added.';
            }

            return {
                one: '1 merchant rule has been added.',
                other: `${count} merchant rules have been added.`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: "1 category was skipped because it doesn't exist in this workspace.",
            other: `${count} categories were skipped because they don't exist in this workspace.`,
        }),
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: "1 vendor was skipped because it doesn't exist in this workspace.",
            other: `${count} vendors were skipped because they don't exist in this workspace.`,
        }),
        importMerchantRulesRequiredColumns: 'Oops! You must map at least one "Merchant is" or "Merchant contains" column, plus at least one field to update. Please review and try again.',
        importTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: '1 transaction has been imported.',
            other: `${count} transactions have been imported.`,
        }),
        importStatementSuccessfulDescription: 'Your bank statement has been uploaded.',
        importFailedTitle: 'Import failed',
        importFailedDescription: 'Please ensure all fields are filled out correctly and try again. If the problem persists, please reach out to Concierge.',
        importDescription: 'Choose which fields to map from your spreadsheet by clicking the dropdown next to each imported column below.',
        sizeNotMet: 'File size must be greater than 0 bytes',
        invalidFileMessage:
            'The file you uploaded is either empty or contains invalid data. Please ensure that the file is correctly formatted and contains the necessary information before uploading it again.',
        importSpreadsheetLibraryError: 'Failed to load spreadsheet module. Please check your internet connection and try again.',
        importSpreadsheet: 'Import spreadsheet',
        importWorkflows: 'Import workflows',
        downloadWorkflows: 'Download workflows',
        downloadCSV: 'Download CSV',
        importMemberConfirmation: () => ({
            one: `Please confirm the details below for a new workspace member that will be added as part of this upload. Existing members won’t receive any role updates or invite messages.`,
            other: (count: number) =>
                `Please confirm the details below for the ${count} new workspace members that will be added as part of this upload. Existing members won’t receive any role updates or invite messages.`,
        }),
    },
    receipt: {
        upload: 'Upload receipt',
        uploadMultiple: 'Upload receipts',
        desktopSubtitleSingle: `or drag and drop it here`,
        desktopSubtitleMultiple: `or drag and drop them here`,
        alternativeMethodsTitle: 'Other ways to add receipts:',
        alternativeMethodsDownloadApp: ({downloadUrl}: {downloadUrl: string}) => `<label-text><a href="${downloadUrl}">Download the app</a> to scan from your phone</label-text>`,
        alternativeMethodsForwardReceipts: ({email}: {email: string}) => `<label-text>Forward receipts to <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}: {phoneNumber: string; contactMethodsUrl: string}) =>
            `<label-text><a href="${contactMethodsUrl}">Add your number</a> to text receipts to ${phoneNumber}</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}: {phoneNumber: string}) => `<label-text>Text receipts to ${phoneNumber} (US numbers only)</label-text>`,
        takePhoto: 'Take a photo',
        cameraAccess: 'Camera access is required to take pictures of receipts.',
        deniedCameraAccess: `Camera access still hasn't been granted, please follow <a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">these instructions</a>.`,
        cameraErrorTitle: 'Camera error',
        cameraErrorMessage: 'An error occurred while taking a photo. Please try again.',
        locationAccessTitle: 'Allow location access',
        locationAccessMessage: 'Location access helps us keep your timezone and currency accurate wherever you go.',
        locationErrorTitle: 'Allow location access',
        locationErrorMessage: 'Location access helps us keep your timezone and currency accurate wherever you go.',
        allowLocationFromSetting: `Location access helps us keep your timezone and currency accurate wherever you go. Please allow location access from your device's permission settings.`,
        dropTitle: 'Let it go',
        dropMessage: 'Drop your file here',
        flash: 'Flash',
        flipCamera: 'Flip camera',
        multiScan: 'Multi-scan',
        receiptEnhancements: 'Receipt enhancements',
        receiptEnhancementsEnabled: 'Receipt enhancements enabled',
        processingReceipt: 'Processing receipt...',
        receiptCaptured: 'Receipt captured',
        autoCaptureHoldStill: 'Hold still, capturing receipt',
        autoCapturePointAtReceipt: 'Point the camera at a receipt',
        autoCaptureMoveCloser: 'Move closer',
        autoCaptureMoveBack: 'Move back to fit the whole receipt',
        autoCaptureMoveAway: 'Move the camera away to scan again',
        autoCaptureHoldSteady: 'Hold steady',
        shutter: 'Take photo',
        gallery: 'Gallery',
        deleteReceipt: 'Delete receipt',
        deleteConfirmation: 'Are you sure you want to delete this receipt?',
        addReceipt: 'Add receipt',
        addAdditionalReceipt: 'Add additional receipt',
        scanFailed: "The receipt couldn't be scanned, as it's missing a merchant, date, or amount.",
        crop: 'Crop',
        translate: 'Translate',
        viewOriginal: 'View original',
        translationDisclaimer: 'AI can make mistakes. Please double-check the original.',
        translationCurrency: ({currency}: {currency: string}) => `Currency: ${currency}`,
        translationTotalWithExpenseAmount: ({total, expenseAmount}: {total: string; expenseAmount: string}) => `${total} (${expenseAmount})`,
        translationError: {
            unreadable: "We couldn't read this receipt clearly enough to translate it.",
            alreadyInLanguage: 'This receipt is already in your language.',
            generic: "We couldn't translate this receipt. Please try again.",
        },
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `Page ${page} of ${pageCount}`,
        addImage: 'Add image',
        addPageHint: 'Take one photo per page, in order. For a long receipt, overlap each part a little.',
        deleteImage: 'Delete image',
        deleteImageConfirmation: 'Are you sure you want to delete this image?',
        addAReceipt: {
            phrase1: 'Add a receipt',
            phrase2: 'or drag and drop one here',
        },
    },
    quickAction: {
        scanReceipt: 'Scan receipt',
        recordDistance: 'Track distance',
        requestMoney: 'Create expense',
        perDiem: 'Create per diem',
        splitBill: 'Split expense',
        splitScan: 'Split receipt',
        splitDistance: 'Split distance',
        paySomeone: (name?: string) => `Pay ${name ?? 'someone'}`,
        assignTask: 'Assign task',
        header: 'Quick action',
        noLongerHaveReportAccess: 'You no longer have access to your previous quick action destination. Pick a new one below.',
        updateDestination: 'Update destination',
        createReport: 'Create report',
        createTimeExpense: 'Create time expense',
    },
    iou: {
        homeAddressRequired: {
            title: 'Home address is required',
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `Before you track distance, you need to add your home address to your private profile. ${workspaceName} uses this address for commuter deductions.`
                    : 'Before you track distance, you need to add your home address to your private profile. This workspace uses this address for commuter deductions.',
            cta: 'Add Home Address',
        },
        expenseAdded: 'Expense added',
        invoiceSent: 'Invoice sent',
        amount: 'Amount',
        percent: 'Percent',
        date: 'Date',
        taxAmount: 'Tax amount',
        taxRate: 'Tax rate',
        approve: ({formattedAmount}: {formattedAmount?: string} = {}) => (formattedAmount ? `Approve ${formattedAmount}` : 'Approve'),
        approved: 'Approved',
        cash: 'Cash',
        card: 'Card',
        purchase: 'Purchase',
        split: 'Split',
        splitExpense: 'Split expense',
        splitDates: 'Split dates',
        splitDateRange: (startDate: string, endDate: string, count: number) => `${startDate} to ${endDate} (${count} days)`,
        splitExpenseSubtitle: (amount: string, merchant: string) => `${amount} from ${merchant}`,
        splitByPercentage: 'Split by percentage',
        splitByDate: 'Split by date',
        addSplit: 'Add split',
        makeSplitsEven: 'Make splits even',
        editSplits: 'Edit splits',
        totalAmountGreaterThanOriginal: (amount: string) => `Total amount is ${amount} greater than the original expense.`,
        totalAmountLessThanOriginal: (amount: string) => `Total amount is ${amount} less than the original expense.`,
        splitExpenseZeroAmount: 'Please enter a valid amount before continuing.',
        splitExpenseZeroDistance: 'Please enter a valid distance before continuing.',
        splitExpenseOneMoreSplit: 'No splits added. Add at least one to save.',
        splitExpenseEditTitle: (amount: string, merchant: string) => `Edit ${amount} for ${merchant}`,
        removeSplit: 'Remove split',
        splitExpenseCannotBeEditedModalTitle: "This expense can't be edited",
        splitExpenseCannotBeEditedModalDescription: 'Approved or paid expenses cannot be edited',
        paySomeone: (name?: string) => `Pay ${name ?? 'someone'}`,
        splitExpenseDistanceErrorModalDescription: 'Please fix the distance rate error and try again.',
        splitExpensePerDiemRateErrorModalDescription: 'Please fix the per diem rate error and try again.',
        expense: 'Expense',
        categorize: 'Categorize',
        share: 'Share',
        participants: 'Participants',
        createExpense: 'Create expense',
        trackDistance: 'Track distance',
        createExpenses: (expensesNumber: number) => `Create ${expensesNumber} expenses`,
        removeExpense: 'Remove expense',
        removeThisExpense: 'Remove this expense',
        editMultipleDescription: 'Changes will be set for all expenses and will override any previously set values.',
        updatedExpenses: () => ({
            one: 'Updated 1 expense',
            other: (count: number) => `Updated ${count} expenses`,
        }),
        removeExpenseConfirmation: 'Are you sure you want to remove this receipt? This action cannot be undone.',
        addExpense: 'Add expense',
        createAnExpense: 'Create an expense',
        chooseRecipient: 'Choose recipient',
        createExpenseWithAmount: ({amount}: {amount: string}) => `Create ${amount} expense`,
        confirmDetails: 'Confirm details',
        pay: 'Pay',
        cancelPayment: 'Cancel payment',
        cancelPaymentConfirmation: 'Are you sure that you want to cancel this payment?',
        viewDetails: 'View details',
        pending: 'Pending',
        canceled: 'Canceled',
        posted: 'Posted',
        deleteReceipt: 'Delete receipt',
        findExpense: 'Find expense',
        deletedTransaction: (amount: string, merchant: string) => `deleted an expense (${amount} for ${merchant})`,
        movedFromReport: (reportName: string) => `moved an expense from ${reportName}`,
        movedFromReportNoName: 'moved an expense',
        movedTransactionTo: (reportUrl: string, reportName: string) => `moved this expense to <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionToAnotherReport: 'moved this expense to another report',
        movedTransactionFrom: (reportUrl: string, reportName: string) => `moved this expense from <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionFromAnotherReport: 'moved this expense from another report',
        mergedReports: ({reportNames}: {reportNames: string}) => ({
            one: `merged ${reportNames} into this report`,
            other: (count: number) => `merged ${count} reports into this report: ${reportNames}`,
        }),
        unreportedTransaction: (reportUrl: string) => `moved this expense to your <a href="${reportUrl}">personal space</a>`,
        movedAction: (shouldHideMovedReportUrl: boolean, movedReportUrl: string, newParentReportUrl: string, toPolicyName: string) => {
            if (shouldHideMovedReportUrl) {
                return `moved this report to the <a href="${newParentReportUrl}">${toPolicyName}</a> workspace`;
            }
            return `moved this <a href="${movedReportUrl}">report</a> to the <a href="${newParentReportUrl}">${toPolicyName}</a> workspace`;
        },
        pendingMatchWithCreditCard: 'Receipt pending match with card transaction',
        pendingMatch: 'Pending match',
        pendingMatchWithCreditCardDescription: 'Receipt pending match with card transaction. Mark as cash to cancel.',
        markAsCash: 'Mark as cash',
        confirmApproveReportViolations: {
            title: 'Approve anyway?',
            description: 'This report has policy violations. Are you sure you want to approve it without making changes?',
        },
        confirmSubmitReportViolations: {
            title: 'Submit report?',
            description: 'This report has policy violations. Are you sure you want to submit it without making changes?',
            titleMarkAsDone: 'Mark as done?',
            descriptionMarkAsDone: 'This report has policy violations. Are you sure you want to mark it as done without making changes?',
            rejectedExpense: 'Rejected expense not marked as resolved',
            reportRejected: 'Report previously rejected',
            pendingCardMatch: 'Expense awaiting a potential match with a card transaction',
        },
        routePending: 'Route pending...',
        automaticallyEnterExpenseDetails: 'Concierge will fill in the details for you.',
        receiptScanning: () => ({
            one: 'Receipt scanning...',
            other: 'Receipts scanning...',
        }),
        scanMultipleReceipts: 'Scan multiple receipts',
        scanMultipleReceiptsDescription: "Snap photos of all your receipts at once, then confirm details yourself or we'll do it for you.",
        receiptScanInProgress: 'Receipt scan in progress',
        receiptScanInProgressDescription: 'Receipt scan in progress. Check back later or enter the details now.',
        removeFromReport: 'Remove from report',
        moveToPersonalSpace: 'Move expenses to your personal space',
        duplicateTransaction: (isSubmitted: boolean) =>
            !isSubmitted
                ? 'Potential duplicate expenses identified. Review duplicates to enable submission.'
                : 'Potential duplicate expenses identified. Review duplicates to enable approval.',
        receiptIssuesFound: () => ({
            one: 'Issue found',
            other: 'Issues found',
        }),
        fieldPending: 'Pending...',
        defaultRate: 'Default rate',
        receiptMissingDetails: 'Receipt missing details',
        missingAmount: 'Missing amount',
        missingMerchant: 'Missing merchant',
        receiptStatusTitle: 'Scanning…',
        receiptStatusText: "Only you can see this receipt when it's scanning. Check back later or enter the details now.",
        receiptScanningFailed: 'Receipt scanning failed. Please enter the details manually.',
        allTransactionsPendingNextStep: "All transactions are pending. You can't submit this report until they post in a few days.",
        companyInfo: 'Company info',
        companyInfoDescription: 'We need a few more details before you can send your first invoice.',
        yourCompanyName: 'Your company name',
        yourCompanyWebsite: 'Your company website',
        yourCompanyWebsiteNote: "If you don't have a website, you can provide your company's LinkedIn or social media profile instead.",
        invalidDomainError: 'You have entered an invalid domain. To continue, please enter a valid domain.',
        publicDomainError: 'You have entered a public domain. To continue, please enter a private domain.',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} expense`,
                other: (count: number) => `${formattedCount ?? count} expenses`,
            };
        },
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} report`,
                other: (count: number) => `${formattedCount ?? count} reports`,
            };
        },
        deleteExpense: () => ({
            one: 'Delete expense',
            other: 'Delete expenses',
        }),
        deleteConfirmation: () => ({
            one: 'Are you sure that you want to delete this expense?',
            other: 'Are you sure that you want to delete these expenses?',
        }),
        deletePendingExpense: 'Delete pending expense',
        deleteConfirmationPendingBYOC: "Are you sure that you want to delete this expense? It's pending and we may import it again if it posts.",
        deleteConfirmationSomePendingBYOC: 'Are you sure that you want to delete these expenses? Some of them are pending and we may import them again if they post.',
        deleteReport: () => ({
            one: 'Delete report',
            other: 'Delete reports',
        }),
        deleteReportConfirmation: () => ({
            one: 'Are you sure that you want to delete this report?',
            other: 'Are you sure that you want to delete these reports?',
        }),
        deleteExpenseReportConfirmation: 'Are you sure that you want to delete this report? All expenses in this report will become unreported.',
        deleteAllSelectedExpensesConfirmation: "Are you sure that you want to delete all selected expenses, including any that haven't loaded yet?",
        deleteAllSelectedExpensesSomePendingConfirmation:
            "Are you sure that you want to delete all selected expenses, including any that haven't loaded yet? Some of them are pending and we may import them again if they post.",
        deleteAllSelectedReportsConfirmation: "Are you sure that you want to delete all selected reports, including any that haven't loaded yet?",
        settledExpensify: 'Paid',
        paidStatusMarkedAsPaid: 'Marked as paid',
        paidStatusWithdrawing: 'Withdrawing',
        paidStatusConfirmed: 'Confirmed',
        done: 'Done',
        deleted: 'Deleted',
        settledElsewhere: 'Paid elsewhere',
        individual: 'Individual',
        business: 'Business',
        settlePersonal: (formattedAmount?: string) => (formattedAmount ? `Pay ${formattedAmount} as an individual` : `Pay with personal account`),
        settleWallet: (formattedAmount?: string) => (formattedAmount ? `Pay ${formattedAmount} with wallet` : `Pay with wallet`),
        settlePayment: (formattedAmount: string) => `Pay ${formattedAmount}`,
        settleBusiness: (formattedAmount?: string) => (formattedAmount ? `Pay ${formattedAmount} as a business` : `Pay with business account`),
        payElsewhere: (formattedAmount?: string) => (formattedAmount ? `Mark ${formattedAmount} as paid` : `Mark as paid`),
        payViaABA: 'Pay via ABA',
        payViaABADifferentWorkspaces: 'You can only pay reports on the same workspace.',
        waitForABAFile: 'Please wait while we generate the ABA file.',
        successABAFile: "Your ABA file has been generated! If it didn't automatically download, use the button below.",
        missingABADepositAccount: ({name}: {name: string}) => `${name} doesn't have an AUD bank account. Please ask them to add one and try again.`,
        submittersMissingABADepositAccount: "One or more submitters don't have an AUD bank account. Please ask them to add one and try again.",
        reportsWithNothingToPayViaABA: "One or more reports have nothing to pay, so they weren't included in the ABA file.",
        nothingToPayViaABA: 'The selected reports have nothing to pay, so no ABA file was created.',
        reportsLeftOutOfABAFile: "One or more reports weren't included in the ABA file. Please try again later.",
        confirmPaymentReceivedModalTitle: 'Confirm payment received',
        receivedPayment: 'Received payment',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}received payment`,
        receivedPaymentConfirmation: "Please proceed only if you've already received payment outside of Expensify.",
        confirmReceivedPayment: "Yes, I've received payment",
        settleInvoicePersonal: (amount?: string, last4Digits?: string) => (amount ? `paid ${amount} with personal account ${last4Digits}` : `Paid with personal account`),
        settleInvoiceBusiness: (amount?: string, last4Digits?: string) => (amount ? `paid ${amount} with business account ${last4Digits}` : `Paid with business account`),
        payWithPolicy: (policyName: string, formattedAmount?: string) => (formattedAmount ? `Pay ${formattedAmount} via ${policyName}` : `Pay via ${policyName}`),
        bankPaySkippedReportsDescription:
            "These reports weren't paid through the bank account because they are either non-reimbursable or have a total amount of zero or less. You can manually mark them as paid if you'd prefer.",
        bankPayAllReportsSkippedDescription: 'The reports selected are non-reimbursable or have a total amount of zero or less. You can manually mark these reports as paid if preferred.',
        bankPayReportSkippedDescription: 'This report is non-reimbursable or has a total amount of zero or less. You can manually mark it as paid if preferred.',
        businessBankAccount: (amount?: string, last4Digits?: string) => (amount ? `paid ${amount} with bank account ${last4Digits}` : `paid with bank account ${last4Digits}`),
        automaticallyPaidWithBusinessBankAccount: (amount?: string, last4Digits?: string) =>
            `paid ${amount ? `${amount} ` : ''}with bank account ${last4Digits} via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">workspace rules</a>`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}: {paymentMessage: string; expectedDateMessage: string}) => `${paymentMessage}. ${expectedDateMessage}`,
        invoicePersonalBank: (lastFour: string) => `Personal account • ${lastFour}`,
        invoiceBusinessBank: (lastFour: string) => `Business Account • ${lastFour}`,
        nextStep: 'Next steps',
        finished: 'Finished',
        flip: 'Flip',
        sendInvoice: (amount: string) => `Send ${amount} invoice`,
        expenseAmount: (formattedAmount: string, comment?: string) => `${formattedAmount}${comment ? ` for ${comment}` : ''}`,
        submitted: (memo?: string) => `submitted${memo ? `, saying ${memo}` : ''}`,
        markedAsDone: (memo?: string) => `marked as done${memo ? `, saying ${memo}` : ''}`,
        automaticallySubmitted: `submitted via <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">delay submissions</a>`,
        queuedToSubmitViaDEW: 'queued to submit via custom approval workflow',
        failedToAutoSubmitViaDEW: (reason: string) => `failed to submit the report via <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">delay submissions</a>. ${reason}`,
        failedToSubmitViaDEW: (reason: string) => `failed to submit the report. ${reason}`,
        failedToAutoApproveViaDEW: (reason: string) => `failed to approve via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">workspace rules</a>. ${reason}`,
        failedToApproveViaDEW: (reason: string) => `failed to approve. ${reason}`,
        queuedToApproveViaDEW: 'queued to approve via custom approval workflow',
        trackedAmount: (formattedAmount: string, comment?: string) => `tracking ${formattedAmount}${comment ? ` for ${comment}` : ''}`,
        splitAmount: (amount: string) => `split ${amount}`,
        didSplitAmount: (formattedAmount: string, comment?: string) => `split ${formattedAmount}${comment ? ` for ${comment}` : ''}`,
        yourSplit: (amount: string) => `Your split ${amount}`,
        payerOwesAmount: (amount: number | string, payer: string, comment?: string) => `${payer} owes ${amount}${comment ? ` for ${comment}` : ''}`,
        payerOwes: (payer: string) => `${payer} owes: `,
        payerPaidAmount: (amount: number | string, payer?: string) => `${payer ? `${payer} ` : ''}paid ${amount}`,
        payerPaid: (payer: string) => `${payer} paid: `,
        payerSpentAmount: (amount: number | string, payer?: string) => `${payer} spent ${amount}`,
        payerSpent: (payer: string) => `${payer} spent: `,
        managerApproved: (manager: string) => `${manager} approved:`,
        managerApprovedAmount: (manager: string, amount: number | string) => `${manager} approved ${amount}`,
        payerSettled: (amount: number | string) => `paid ${amount}`,
        automaticallyApproved: `approved via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">workspace rules</a>`,
        approvedAmount: (amount: number | string) => `approved ${amount}`,
        approvedMessage: `approved`,
        unapproved: `unapproved`,
        automaticallyForwarded: `approved via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">workspace rules</a>`,
        forwarded: (memo?: string) => `approved${memo ? `, saying ${memo}` : ''}`,
        rejectedThisReport: 'rejected',
        waitingOnBankAccount: (submitterDisplayName: string) => `started payment, but is waiting for ${submitterDisplayName} to add a personal bank account.`,
        waitingOnVendorBankAccount: (vendorDisplayName?: string) =>
            vendorDisplayName ? `started payment, but is waiting for ${vendorDisplayName} to add a bank account.` : 'started payment, but is waiting for the vendor to add a bank account.',
        adminCanceledRequest: 'canceled the payment',
        canceledRequest: (amount: string, submitterDisplayName: string) =>
            `canceled the ${amount} payment, because ${submitterDisplayName} did not enable their Expensify Wallet within 30 days`,
        settledAfterAddedBankAccount: (submitterDisplayName: string, amount: string) => `${submitterDisplayName} added a bank account. The ${amount} payment has been made.`,
        paidElsewhere: (payer?: string, comment?: string) => `${payer ? `${payer} ` : ''}marked as paid${comment ? `, saying "${comment}"` : ''}`,
        paidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}paid with wallet`,
        automaticallyPaidWithExpensify: (payer?: string) =>
            `${payer ? `${payer} ` : ''}paid with Expensify via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">workspace rules</a>`,
        reimbursedThisReport: 'reimbursed this report',
        paidThisBill: 'paid this bill',
        reimbursedOnBehalfOf: (actor: string) => `on behalf of ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `from the bank account ending in ${debitBankAccount}`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `paid ${amount} from account ${debitBankAccount} to account ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) => `${submitter} added a bank account, taking report off hold. Reimbursement is initiated`,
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
                ? `. Money is on its way to your${creditBankAccount ? ` bank account ending in ${creditBankAccount}` : ' account'}. Reimbursement estimated to complete on ${expectedDate}.`
                : `. Money is on its way to ${submitterLogin}'s${creditBankAccount ? ` bank account ending in ${creditBankAccount}` : ' account'}. Reimbursement estimated to complete on ${expectedDate}.`,
        reimbursedWithCheck: ' via check.',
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
            const paymentMethod = isCard ? 'card' : 'bank account';
            return isCurrentUser
                ? `. Money is on its way to your${creditBankAccount ? ` bank account ending in ${creditBankAccount}` : ' account'} (paid via ${paymentMethod}). This generally takes 4-5 business days.`
                : `. Money is on its way to ${submitterLogin}'s${creditBankAccount ? ` bank account ending in ${creditBankAccount}` : ' account'} (paid via ${paymentMethod}). This generally takes 4-5 business days.`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            ` with direct deposit (ACH)${creditBankAccount ? ` to the bank account ending in ${creditBankAccount}. ` : '. '}${expectedDate ? `The reimbursement is estimated to complete by ${expectedDate}.` : 'This generally takes 4-5 business days.'}`,
        noReimbursableExpenses: 'This report has an invalid amount',
        pendingConversionMessage: "Total will update when you're back online",
        changedTheExpense: 'changed the expense',
        addedReceipt: 'added a receipt',
        removedReceipt: 'removed a receipt',
        setTheRequest: (valueName: string, newValueToDisplay: string) => `the ${valueName} to ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, newAmountToDisplay: string) =>
            `set the ${translatedChangedField} to ${newMerchant}, which set the amount to ${newAmountToDisplay}`,
        removedTheRequest: (valueName: string, oldValueToDisplay: string) => `the ${valueName} (previously ${oldValueToDisplay})`,
        updatedTheRequest: (valueName: string, newValueToDisplay: string, oldValueToDisplay: string) => `the ${valueName} to ${newValueToDisplay} (previously ${oldValueToDisplay})`,
        updatedTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, oldMerchant: string, newAmountToDisplay: string, oldAmountToDisplay: string) =>
            `changed the ${translatedChangedField} to ${newMerchant} (previously ${oldMerchant}), which updated the amount to ${newAmountToDisplay} (previously ${oldAmountToDisplay})`,
        basedOnAI: 'based on past activity',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) => (rulesLink ? `based on <a href="${rulesLink}">workspace rules</a>` : 'based on workspace rule'),
        threadExpenseReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} ${comment ? `for ${comment}` : 'expense'}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `Invoice Report #${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} sent${comment ? ` for ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName?: string, workspaceName?: string) => `moved expense from personal space to ${workspaceName ?? `chat with ${reportName}`}`,
        movedToPersonalSpace: 'moved expense to personal space',
        error: {
            invalidCategoryLength: 'The category name exceeds 255 characters. Please shorten it or choose a different category.',
            invalidTagLength: 'The tag name exceeds 255 characters. Please shorten it or choose a different tag.',
            invalidAmount: 'Please enter a valid amount before continuing',
            invalidDistance: 'Please enter a valid distance before continuing',
            invalidReadings: 'Please enter both start & end readings to continue',
            negativeDistanceNotAllowed: 'End reading must be greater than start reading',
            distanceAmountTooLarge: 'The total amount is too large. Reduce the distance or lower the rate.',
            distanceAmountTooLargeReduceDistance: 'The total amount is too large. Reduce the distance.',
            distanceAmountTooLargeReduceRate: 'The total amount is too large. Lower the rate.',
            odometerReadingTooLarge: (formattedMax: string) => `Odometer readings cannot exceed ${formattedMax}.`,
            stitchOdometerImagesFailed: 'Failed to combine odometer images. Please try again later.',
            unableToSubmitReport: 'Unable to submit report',
            unableToMarkAsDone: 'Unable to mark as done',
            allTransactionsPendingDescription: "You can't submit this report because all transactions are pending. They may take a few days to post.",
            allTransactionsPendingMarkAsDoneDescription: "You can't mark this report as done because all transactions are pending. They may take a few days to post.",
            allExpensesOnHoldDescription: "You can't submit this report because all expenses are on hold. Remove the hold to submit.",
            allExpensesOnHoldMarkAsDoneDescription: "You can't mark this report as done because all expenses are on hold. Remove the hold to continue.",
            pendingStatementCardExpensesDescription: 'Wait for pending card transactions to post, then submit the report again.',
            pendingStatementCardExpensesMarkAsDoneDescription: 'Wait for pending card transactions to post, then mark the report as done.',
            pendingStatementCardExpensesAskAdminDescription: 'Ask a workspace admin to fix the card connection so pending transactions can update before you resubmit.',
            pendingStatementCardExpensesAskAdminMarkAsDoneDescription:
                'Ask a workspace admin to fix the card connection so pending transactions can update before you mark the report as done.',
            pendingStatementCardExpensesFixConnectionDescription: (companyCardsRoute: string) =>
                `Fix the card connection in <a href="${companyCardsRoute}">Company cards</a> so pending transactions can update before you resubmit.`,
            pendingStatementCardExpensesFixConnectionMarkAsDoneDescription: (companyCardsRoute: string) =>
                `Fix the card connection in <a href="${companyCardsRoute}">Company cards</a> so pending transactions can update before you mark the report as done.`,
            heldCorporateCardExpensesDescription: "You can't submit this report because its held company card expenses can't be moved off this card statement. Remove the hold to submit.",
            heldCorporateCardExpensesMarkAsDoneDescription:
                "You can't mark this report as done because its held company card expenses can't be moved off this card statement. Remove the hold to continue.",
            reportsNotSubmittedTitle: 'Submit reports',
            reportsNotMarkedAsDoneTitle: 'Mark reports as done',
            reportsNotSubmittedDescription: "These reports couldn't be submitted. Check that expenses aren't held or pending, then try again.",
            reportsNotMarkedAsDoneDescription: "These reports couldn't be marked as done. Check that expenses aren't held or pending, then try again.",
            failedToSaveOdometerDraft: "Couldn't save your odometer draft. Please try again.",
            invalidIntegerAmount: 'Please enter a whole dollar amount before continuing',
            invalidTaxAmount: (amount: string) => `Maximum tax amount is ${amount}`,
            invalidSplit: 'The sum of splits must equal the total amount',
            invalidSplitParticipants: 'Please enter an amount greater than zero for at least two participants',
            invalidSplitYourself: 'Please enter a non-zero amount for your split',
            noParticipantSelected: 'Please select a participant',
            other: 'Unexpected error. Please try again later.',
            payFailedExpenseDeleted: 'The payment failed because the expense report was deleted.',
            genericCreateFailureMessage: 'Unexpected error submitting this expense. Please try again later.',
            genericCreateInvoiceFailureMessage: 'Unexpected error sending this invoice. Please try again later.',
            genericHoldExpenseFailureMessage: 'Unexpected error holding this expense. Please try again later.',
            genericMergeDuplicatesFailureMessage: 'Unexpected error merging these expenses. Please try again later.',
            genericUnholdExpenseFailureMessage: 'Unexpected error taking this expense off hold. Please try again later.',
            receiptDeleteFailureError: 'Unexpected error deleting this receipt. Please try again later.',
            receiptFailureMessage: '<rbr>There was an error uploading your receipt. Please <a href="download">save the receipt</a> and <a href="retry">try again</a> later.</rbr>',
            receiptFailureMessageShort: 'There was an error uploading your receipt.',
            receiptUploadFailedMessage: 'Upload failed. Try again or save for later.',
            receiptUploadFailedSaveOnlyMessage: 'Upload failed. Save your receipt to keep it.',
            saveReceipt: 'Save receipt',
            genericDeleteFailureMessage: 'Unexpected error deleting this expense. Please try again later.',
            genericEditFailureMessage: 'Unexpected error editing this expense. Please try again later.',
            descriptionTooLong: 'This description is too long. Shorten it or remove some formatting.',
            genericSplitFailureMessage: 'Unexpected error splitting this expense. Please try again later.',
            genericSmartscanFailureMessage: 'Transaction is missing fields',
            duplicateWaypointsErrorMessage: 'Please remove duplicate waypoints',
            atLeastTwoDifferentWaypoints: 'Please enter at least two different addresses',
            splitExpenseMultipleParticipantsErrorMessage: 'An expense cannot be split between a workspace and other members. Please update your selection.',
            invalidMerchant: 'Please enter a valid merchant',
            atLeastOneAttendee: 'At least one attendee must be selected',
            invalidQuantity: 'Please enter a valid quantity',
            quantityGreaterThanZero: 'Quantity must be greater than zero',
            invalidSubrateLength: 'There must be at least one subrate',
            invalidRate: 'Rate not valid for this workspace. Please select an available rate from the workspace.',
            endDateBeforeStartDate: "The end date can't be before the start date",
            endDateSameAsStartDate: "The end date can't be the same as the start date",
            manySplitsProvided: `The maximum splits allowed is ${CONST.IOU.SPLITS_LIMIT}.`,
            dateRangeExceedsMaxDays: `The date range can't exceed ${CONST.IOU.SPLITS_LIMIT} days.`,
        },
        dismissReceiptError: 'Dismiss error',
        dismissReceiptErrorConfirmation: 'Heads up! Dismissing this error will remove your uploaded receipt entirely. Are you sure?',
        waitingOnEnabledWallet: (submitterDisplayName: string) => `started settling up. Payment is on hold until ${submitterDisplayName} enables their wallet.`,
        enableWallet: 'Enable wallet',
        hold: 'Hold',
        sendToSomeone: 'Send to someone',
        submitToEmployer: 'Submit to my employer',
        unhold: 'Remove hold',
        holdExpense: () => ({
            one: 'Hold expense',
            other: 'Hold expenses',
        }),
        unholdExpense: 'Unhold expense',
        heldExpense: 'held this expense',
        unheldExpense: 'unheld this expense',
        undeletedExpense: 'undeleted this expense',
        moveUnreportedExpense: 'Move unreported expense',
        addExistingExpense: 'Add existing expense',
        selectExistingExpense: 'Select at least one expense to add to the report.',
        emptyStateExistingExpenseTitle: 'No existing expenses',
        emptyStateExistingExpenseSubtitle: 'Looks like you don’t have any existing expenses. Try creating one below.',
        addExistingExpenseConfirm: 'Add to report',
        newReport: 'New report',
        explainHold: () => ({
            one: "Explain why you're holding this expense.",
            other: "Explain why you're holding these expenses.",
        }),
        explainHoldApprover: () => ({
            one: 'Explain what you need before approving this expense.',
            other: 'Explain what you need before approving these expenses.',
        }),
        retracted: 'retracted',
        retract: 'Retract',
        reopened: 'reopened',
        reopenReport: 'Reopen report',
        reopenExportedReportConfirmation: ({connectionName}: {connectionName: string}) =>
            `This report has already been exported to ${connectionName}. Changing it may lead to data discrepancies. Are you sure you want to reopen this report?`,
        reason: 'Reason',
        holdReasonRequired: 'A reason is required when holding.',
        expenseWasPutOnHold: 'Expense was put on hold',
        expenseOnHold: 'This expense was put on hold. Please review the comments for next steps.',
        expensesOnHold: 'All expenses were put on hold. Please review the comments for next steps.',
        expenseDuplicate: 'This expense has similar details to another one. Please review the duplicates to continue.',
        someDuplicatesArePaid: 'Some of these duplicates have been approved or paid already.',
        someDuplicatesAreUnavailable: "Some of these duplicates couldn't be loaded, so you can only keep all of them.",
        cardDuplicatesCannotBeMerged: "Card expenses can't be merged with each other, so you can only keep all of them.",
        keepCardDuplicate: "Card expenses can't be removed, so keep the card expense.",
        reviewDuplicates: 'Review duplicates',
        keepAll: 'Keep all',
        keepSelected: 'Keep selected',
        noDuplicatesTitle: 'All set!',
        noDuplicatesDescription: 'There are no duplicate transactions for review here.',
        confirmApprove: 'Confirm approval amount',
        confirmApprovalWithHeldAmount: 'Report contains held expenses. Approve only compliant expenses, or approve the entire report?',
        confirmApprovalAllHoldAmount: 'All expenses are on hold. Approve anyway?',
        confirmPay: 'Confirm payment amount',
        wisePaymentSummary: {
            confirmPayment: 'Confirm payment',
            employeeWillReceive: 'Employee will receive',
            companyWillPay: 'Company will pay',
            totalFees: 'Total fees',
            fxRate: 'FX rate',
            // @context "VET" is a Brazilian Central Bank acronym, not VAT; keep it untranslated. "Effective rate" is an exchange rate after fees and taxes.
            vet: 'VET (effective rate)',
            paymentDetails: 'Payment details',
            downloadReceipt: 'Download receipt',
            companyPaid: 'Company paid',
            employeeReceived: 'Employee received',
            paymentServicesProvidedByWise: 'Payment services are provided by Wise',
            floatingRateNote: ({currency}: {currency: string}) => `The ${currency} exchange rate isn't guaranteed, so the amount the employee receives is an estimate.`,
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>Recipient may receive less due to fees charged by the recipient’s bank and foreign taxes. By clicking ${buttonText}, I accept Wise’s <a href="${CONST.WISE.TERMS_URL}">Terms of Use</a> and <a href="${CONST.WISE.PRIVACY_URL}">Privacy Policy</a>.</muted-text-micro>`,
            payAll: 'Pay all',
            fxRateExpiredTitle: 'FX rate expired',
            fxRatesExpiredTitle: 'FX rates expired',
            fxRateExpiredPrompt: 'Review the latest rate before you pay.',
            fxRatesExpiredPrompt: 'Review the latest rates before you pay.',
            getLatestRate: 'Get latest rate',
            getLatestRates: 'Get latest rates',
            reportCount: ({count}: {count: number}) => ({
                one: '1 report',
                other: `${count} reports`,
            }),
            amountAboveWiseMaximum: ({limit}: {limit: string}) => `The most you can pay through Wise is ${limit}. Pay another way and mark the report as paid.`,
            amountBelowWiseMinimum: ({limit}: {limit: string}) => `The least you can pay through Wise is ${limit}. Pay another way and mark the report as paid.`,
            amountTooSmallForWise: 'This amount is too small to pay through Wise. Pay another way and mark the report as paid.',
            paymentUnavailable: ({currency}: {currency: string}) =>
                `We couldn't set up this payment. Our payment partner can't send money to a ${currency} bank account at the moment, and we've been notified. To pay now, pay another way and mark the report as paid.`,
            amountAboveRecipientMaximum: ({limit}: {limit: string}) => `The most you can send to this recipient is ${limit}.`,
            amountAboveReportLimit: ({limit}: {limit: string}) => `The reimbursement limit for a single report is ${limit}. Split the report into smaller reports to pay it.`,
        },
        confirmPayAmount: "Pay what's not on hold, or pay the entire report.",
        confirmPayAllHoldAmount: () => ({
            one: 'This expense is on hold. Do you want to pay anyway?',
            other: 'These expenses are on hold. Do you want to pay anyway?',
        }),
        payOnly: 'Pay only',
        approveOnly: 'Approve only',
        holdEducationalTitle: 'Should you hold this expense?',
        whatIsHoldExplain: "Hold is like hitting “pause” on an expense until you're ready to submit it.",
        whatIsHoldExplainDM: "Hold is like hitting 'pause' on an expense until you're ready to send it.",
        holdIsLeftBehind: 'Held expenses are left behind even if you submit an entire report.',
        holdIsLeftBehindDM: "Held expenses won't be sent until you remove the hold.",
        unholdWhenReady: "Unhold expenses when you're ready to submit them.",
        unholdWhenReadyDM: "Unhold expenses when you're ready to send them.",
        changePolicyEducational: {
            title: 'You moved this report!',
            description: 'Double-check these items, which tend to change when moving reports to a new workspace.',
            reCategorize: '<strong>Re-categorize any expenses</strong> to comply with workspace rules.',
            workflows: 'This report may now be subject to a different <strong>approval workflow.</strong>',
        },
        changeWorkspace: 'Change workspace',
        set: 'set',
        changed: 'changed',
        removed: 'removed',
        transactionPending: 'Transaction pending.',
        transactionPendingDescription: 'Transaction pending. It may take a few days to post.',
        chooseARate: 'Select a workspace reimbursement rate per mile or kilometer',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} to ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `Valid from ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `Valid until ${endDate}`,
        unapprove: 'Unapprove',
        unapproveReport: 'Unapprove report',
        headsUp: 'Heads up!',
        unapproveWithIntegrationWarning: (accountingIntegration: string) =>
            `This report has already been exported to ${accountingIntegration}. Changing it may lead to data discrepancies. Are you sure you want to unapprove this report?`,
        reimbursable: 'reimbursable',
        nonReimbursable: 'non-reimbursable',
        bookingPending: 'This booking is pending',
        bookingPendingDescription: "This booking is pending because it hasn't been paid yet.",
        bookingArchived: 'This booking is archived',
        bookingArchivedDescription: 'This booking is archived because the trip date has passed. Add an expense for the final amount if needed.',
        attendees: 'Attendees',
        totalPerAttendee: 'Per attendee',
        whoIsYourAccountant: 'Who is your accountant?',
        paymentComplete: 'Payment complete',
        time: 'Time',
        startDate: 'Start date',
        endDate: 'End date',
        startTime: 'Start time',
        endTime: 'End time',
        deleteSubrate: 'Delete subrate',
        deleteSubrateConfirmation: 'Are you sure you want to delete this subrate?',
        quantity: 'Quantity',
        subrateSelection: 'Select a subrate and enter a quantity.',
        qty: 'Qty',
        firstDayText: () => ({
            one: `First day: 1 hour`,
            other: (count: number) => `First day: ${count.toFixed(2)} hours`,
        }),
        lastDayText: () => ({
            one: `Last day: 1 hour`,
            other: (count: number) => `Last day: ${count.toFixed(2)} hours`,
        }),
        tripLengthText: () => ({
            one: `Trip: 1 full day`,
            other: (count: number) => `Trip: ${count} full days`,
        }),
        dates: 'Dates',
        rates: 'Rates',
        submitsTo: (name: string) => `Submits to ${name}`,
        reject: {
            educationalTitle: 'Should you hold or reject?',
            educationalText: "If you're not ready to approve or pay an expense, you can hold or reject it.",
            holdExpenseTitle: 'Hold an expense to ask for more details before approval or payment.',
            approveExpenseTitle: 'Approve other expenses while held expenses stay assigned to you.',
            heldExpenseLeftBehindTitle: 'Held expenses are left behind when you approve an entire report.',
            rejectExpenseTitle: "Reject an expense that you don't intend to approve or pay.",
            reasonPageTitle: 'Reject expense',
            reasonPageDescription: 'Explain why you will not approve this expense.',
            rejectReason: 'Rejection reason',
            markAsResolved: 'Mark as resolved',
            rejectedStatus: 'This expense was rejected. Waiting on you to fix the issues and mark as resolved to enable submission.',
            reportActions: {
                rejectedExpense: 'rejected this expense',
                markedAsResolved: 'marked the rejection reason as resolved',
            },
        },
        rejectReport: {
            title: () => ({
                one: 'Reject report',
                other: 'Reject reports',
            }),
            description: () => ({
                one: 'Explain why you will not approve this report:',
                other: 'Explain why you will not approve these reports:',
            }),
            rejectReason: 'Rejection reason',
            selectTarget: 'Choose the member to reject this report back to for review:',
            lastApprover: 'Last approver',
            submitter: 'Submitter',
            rejectedReportMessage: 'This report was rejected.',
            rejectedNextStep: 'This report was rejected. Waiting on you to fix the issues and manually resubmit.',
            selectMemberError: 'Select a member to reject this report back to.',
            couldNotReject: 'The report could not be rejected. Please try again.',
            couldNotRejectExpense: 'The expense could not be rejected because it may have already been moved or rejected.',
        },
        moveExpenses: 'Move to report',
        autoReport: 'Auto report',
        autoReportDescription: 'Add to draft reports on behalf of the employee',
        moveExpensesError: "You can't move per diem expenses to reports on other workspaces, because the per diem rates may differ between workspaces.",
        moveExpensesMaxTransactionsError: `Reports are limited to ${CONST.REPORT.MAX_TRANSACTIONS} expenses. Please move some to another report.`,
        submitReportTo: {
            sendExpense: 'Submit to anyone',
            sendExpenseSubtitle: 'Invite anyone to Expensify by using their email address or phone number.',
            selectRecipientError: 'Select or enter a recipient to continue.',
        },
        changeApprover: {
            title: 'Change approver',
            header: (workflowSettingLink: string) =>
                `Choose an option to change the approver for this report. (Update your <a href="${workflowSettingLink}">workspace settings</a> to change this permanently for all reports.)`,
            changedApproverMessage: (managerID: number) => `changed the approver to <mention-user accountID="${managerID}"/>`,
            changedFinalApproverMessage: (managerID: number) => `changed the final approver to <mention-user accountID="${managerID}"/>`,
            reassignedApproverMessage: (managerID: number) => `reassigned the approver to <mention-user accountID="${managerID}"/> via a workflow update`,
            reassignedApprovalMessage: (newApproverID: number, previousApproverID?: number) =>
                previousApproverID
                    ? `changed the approver to <mention-user accountID="${newApproverID}"/>, skipped <mention-user accountID="${previousApproverID}"/>`
                    : `changed the approver to <mention-user accountID="${newApproverID}"/>`,
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `This report was sent to <mention-user>@${originalManager}</mention-user> instead of you (their Vacation Delegate) because you are not a member of this report's policy`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `This report was sent to you instead of your Vacation Delegate <mention-user>@${delegate}</mention-user> because they are not a member of this report's policy`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `This report was sent to <mention-user>@${originalManager}</mention-user> instead of their Vacation Delegate <mention-user>@${delegate}</mention-user> because they are not a member of this report's policy`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) =>
                `This report was sent to <mention-user>@${originalManager}</mention-user> for approval since you can't approve your own reports`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `This report was sent to you for approval since your Vacation Delegate, <mention-user>@${delegate}</mention-user> can't approve their own reports`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `This report was sent to <mention-user>@${originalManager}</mention-user> for approval since their Vacation Delegate, <mention-user>@${delegate}</mention-user> can't approve their own reports`,
            actions: {
                addApprover: 'Add approver',
                addApproverSubtitle: 'Add an additional approver to the existing workflow.',
                bypassApprovers: 'Bypass approvers',
                bypassApproversSubtitle: 'Assign yourself as final approver and skip any remaining approvers.',
                reassignApprover: 'Reassign approver',
                reassignApproverSubtitle: 'Skip the current approver and assign a new approver.',
                reassignApproverPageHeader: 'Choose a replacement approver before we route through the rest of the approval workflow.',
            },
            addApprover: {
                subtitle: 'Choose an additional approver for this report before we route through the rest of the approval workflow.',
                bulkSubtitle: 'Choose an additional approver for these reports before we route through the rest of the approval workflow.',
            },
            bulkSubtitle: 'Choose an option to change the approver for these reports.',
        },
        chooseWorkspace: 'Choose a workspace',
        routedDueToDEW: (to: string, reason?: string) => `report routed to ${to}${reason ? ` because ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `1 hour @ ${rate} / hour`,
                other: `${count} hours @ ${rate} / hour`,
            }),
            hrs: 'hrs',
            hours: 'Hours',
            ratePreview: (rate: string) => `${rate} / hour`,
            amountTooLargeError: 'The total amount is too large. Lower the hours or reduce the rate.',
        },
        correctRateError: 'Fix the rate error and try again.',
        AskToExplain: '. <explain-link>Explain<sparkles-icon/></explain-link>',
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge matched this expense to <strong>${vendorName}</strong>`,
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `distance rates updated for the new workspace - ${policyName}`,
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? 'marked the expense as "reimbursable"' : 'marked the expense as "non-reimbursable"'),
            billable: (value: boolean) => (value ? 'marked the expense as "billable"' : 'marked the expense as "non-billable"'),
            tax: (value: string, isFirst: boolean) => (isFirst ? `set the tax rate to "${value}"` : `tax rate to "${value}"`),
            reportName: (value: string) => `moved this expense to report "${value}"`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `set the ${field} to "${value}"` : `${field} to "${value}"`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} via <a href="${route}">personal expense rules</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} via <a href="${route}">workspace rules</a>`,
        },
        duplicateNonDefaultWorkspacePerDiemError: "You can't duplicate per diem expenses across workspaces because the rates may differ between workspaces.",
        cannotDuplicateDistanceExpense: "You can't duplicate distance expenses across workspaces because the rates may differ between workspaces.",
        bulkDuplicateLimit: `You can duplicate up to ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} expenses at a time. Please select fewer expenses and try again.`,
        taxDisabledAlert: {
            title: 'Tax disabled',
            prompt: 'Enable tax tracking on the workspace to edit the expense details or delete the tax from this expense.',
            confirmText: 'Delete tax',
        },
        categoryDisabledAlert: {
            title: 'Category disabled',
            prompt: 'Enable categories on the workspace to edit the expense details or delete the category from this expense.',
            confirmText: 'Delete category',
        },
        tagDisabledAlert: {
            title: 'Tag disabled',
            prompt: 'Enable tags on the workspace to edit the expense details or delete the tag from this expense.',
            confirmText: 'Delete tag',
        },
    },
    transactionMerge: {
        listPage: {
            header: 'Merge expenses',
            noEligibleExpenseFound: 'No eligible expenses found',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>You don't have any expenses that can be merged with this one. <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">Learn more</a> about eligible expenses.</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}: {reportName: string}) =>
                `Select an <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">eligible expense</a> to merge with <strong>${reportName}</strong>.`,
        },
        receiptPage: {
            header: 'Select receipt',
            pageTitle: 'Select the receipt you want to keep:',
        },
        detailsPage: {
            header: 'Select details',
            pageTitle: 'Select the details you want to keep:',
            noDifferences: 'No differences found between the transactions',
            pleaseSelectError: ({field}: {field: string}) => {
                const article = startsWithVowel(field) ? 'an' : 'a';
                return `Please select ${article} ${field}`;
            },
            pleaseSelectAttendees: 'Please select attendees',
            selectAllDetailsError: 'Select all details before continuing.',
        },
        confirmationPage: {
            header: 'Confirm details',
            pageTitle: "Confirm the details you're keeping. The details you don't keep will be deleted.",
            confirmButton: 'Merge expenses',
            sourceExpenseDeleted: "One of these expenses was deleted, so they can't be merged.",
        },
    },
    share: {
        shareToExpensify: 'Share to Expensify',
        messageInputLabel: 'Message',
    },
    notificationPreferencesPage: {
        header: 'Notification preferences',
        label: 'Notify me about new messages',
        notificationPreferences: {
            always: 'Immediately',
            daily: 'Daily',
            mute: 'Mute',
            // @context UI label indicating that something is concealed or not visible to the user.
            hidden: 'Hidden',
        },
    },
    loginField: {
        numberHasNotBeenValidated: "The number hasn't been validated. Click the button to resend the validation link via text.",
        emailHasNotBeenValidated: "The email hasn't been validated. Click the button to resend the validation link via text.",
    },
    avatarWithImagePicker: {
        uploadPhoto: 'Upload photo',
        removePhoto: 'Remove photo',
        editImage: 'Edit photo',
        viewPhoto: 'View photo',
        imageUploadFailed: 'Image upload failed',
        deleteWorkspaceError: 'Sorry, there was an unexpected problem deleting your workspace avatar',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `The selected image exceeds the maximum upload size of ${maxUploadSizeInMB} MB.`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `Please upload an image larger than ${minHeightInPx}x${minWidthInPx} pixels and smaller than ${maxHeightInPx}x${maxWidthInPx} pixels.`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `Profile picture must be one of the following types: ${allowedExtensions.join(', ')}.`,
    },
    avatarPage: {
        title: 'Edit profile picture',
        upload: 'Upload',
        uploadPhoto: 'Upload photo',
        selectAvatar: 'Select avatar',
        choosePresetAvatar: 'Or choose a custom avatar',
    },
    modal: {
        backdropLabel: 'Modal Backdrop',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Waiting for <strong>you</strong> to add expenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Waiting for <strong>${actor}</strong> to add expenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Waiting for an admin to add expenses.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Waiting for <strong>you</strong> to submit expenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Waiting for <strong>${actor}</strong> to submit expenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Waiting for an admin to submit expenses.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Waiting for <strong>you</strong> to mark this as done.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Waiting for <strong>${actor}</strong> to mark this as done.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Waiting for an admin to mark this as done.`;
                }
                return '';
            },
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `No further action required!`,
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `Change the report's workspace for further actions.`,
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) =>
                `You can only approve in this workspace. Move this report to another one to submit.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `${requiredDepositCurrency} bank account` : 'bank account';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Waiting for <strong>you</strong> to add a ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Waiting for <strong>${actor}</strong> to add a ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Waiting for an admin to add a ${account}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? ` on the ${eta} of each month` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Waiting for your expenses to automatically submit${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Waiting for <strong>${actor}'s</strong> expenses to automatically submit${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Waiting for an admin's expenses to automatically submit${formattedETA}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Waiting for <strong>you</strong> to fix the issues.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Waiting for <strong>${actor}</strong> to fix the issues.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Waiting for an admin to fix the issues.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Waiting for <strong>you</strong> to approve the bill.` : `Waiting for <strong>you</strong> to approve expenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Waiting for <strong>${actor}</strong> to approve the bill.` : `Waiting for <strong>${actor}</strong> to approve expenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Waiting for an admin to approve the bill.` : `Waiting for an admin to approve expenses.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Waiting for <strong>you</strong> to export this report.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Waiting for <strong>${actor}</strong> to export this report.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Waiting for an admin to export this report.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Waiting for <strong>you</strong> to pay this bill.` : `Waiting for <strong>you</strong> to pay expenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Waiting for <strong>${actor}</strong> to pay this bill.` : `Waiting for <strong>${actor}</strong> to pay expenses.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Waiting for an admin to pay this bill.` : `Waiting for an admin to pay expenses.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? ` by ${eta}` : ` ${eta}`;
                }
                return `Waiting for payment to complete${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? ` by ${eta}` : ` ${eta}`;
                }
                return `Waiting for the cancelled payment to finish processing${formattedETA}.`;
            },
            // Every next step message takes the same params, and this one shows none of them
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `Payment on hold, look for another update.`,
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `Oops! Looks like you're submitting to <strong>yourself</strong>. Approving your own reports is <strong>forbidden</strong> by your workspace. Please submit this report to someone else or contact your admin to change the person you submit to.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `This report was rejected. Waiting on <strong>you</strong> to fix the issues and manually resubmit.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `This report was rejected. Waiting on <strong>${actor}</strong> to fix the issues and manually resubmit.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `This report was rejected. Waiting on an admin to fix the issues and manually resubmit.`;
                }
                return '';
            },
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) =>
                `Waiting for you to fix the issues. Your admins have restricted submission of expenses with violations.`,
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>This report can't be submitted. Please review the comments to resolve.</alert-text>`,
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>This report can't be approved. Please review the comments to resolve.</alert-text>`,
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) => `Waiting for you to come back online to determine next steps.`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: 'shortly',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: 'later today',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: 'on Sunday',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: 'on the 1st and 16th of each month',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: 'on the last business day of the month',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: 'on the last day of the month',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: 'at the end of your trip',
        },
        scheduleEta: {
            weekly: {
                monday: 'on Monday',
                tuesday: 'on Tuesday',
                wednesday: 'on Wednesday',
                thursday: 'on Thursday',
                friday: 'on Friday',
                saturday: 'on Saturday',
                sunday: 'on Sunday',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `on the ${firstDay} and ${secondDay} of each month`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `on the ${firstDay} and the last day of each month`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'on the last Monday of the month',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'on the last Tuesday of the month',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'on the last Wednesday of the month',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'on the last Thursday of the month',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'on the last Friday of the month',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'on the last Saturday of the month',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'on the last Sunday of the month',
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: 'This report will be exported after final approval.',
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: 'Reimbursable expenses will be exported when this report is paid.',
        },
    },
    profilePage: {
        profile: 'Profile',
        preferredPronouns: 'Preferred pronouns',
        selectYourPronouns: 'Select your pronouns',
        selfSelectYourPronoun: 'Self-select your pronoun',
        emailAddress: 'Email address',
        setMyTimezoneAutomatically: 'Set my timezone automatically',
        timezone: 'Timezone',
        invalidFileMessage: 'Invalid file. Please try a different image.',
        avatarUploadFailureMessage: 'An error occurred uploading the avatar. Please try again.',
        online: 'Online',
        offline: 'Offline',
        syncing: 'Syncing',
        profileAvatar: 'Profile avatar',
        customInstructions: 'Custom instructions',
        copilotIntoAccount: 'Copilot into account',
        seeChatHistory: 'See chat history',
        viewAgentHistory: 'View agent history',
        publicSection: {
            title: 'Public',
            subtitle: 'These details are displayed on your public profile. Anyone can see them.',
        },
        privateSection: {
            title: 'Private',
            subtitle: "These details are used for travel and payments. They're never shown on your public profile.",
        },
        aiPromptSection: {
            title: 'AI prompt',
            subtitle: 'Write custom instructions',
            prompt: 'Prompt',
            editPrompt: 'Edit prompt',
            promptCannotBeEmpty: 'Prompt cannot be empty',
            saved: 'Saved',
        },
    },
    securityPage: {
        title: 'Security',
        subtitle: 'Keep your account safe.',
        goToSecurity: 'Go back to security page',
    },
    shareCodePage: {
        title: 'Your code',
        subtitle: 'Invite members to Expensify by sharing your personal QR code or referral link.',
    },
    pronounsPage: {
        pronouns: 'Pronouns',
        isShownOnProfile: 'Your pronouns are shown on your profile.',
        placeholderText: 'Search to see options',
    },
    contacts: {
        contactMethods: 'Contact methods',
        featureRequiresValidate: 'This feature requires you to validate your account.',
        validateAccount: 'Validate your account',
        helpText: ({email}: {email: string}) =>
            `Add more ways to log in and send receipts to Expensify.<br/><br/>Add an email address to forward receipts to <a href="mailto:${email}">${email}</a> or add a phone number to text receipts to 47777 (US numbers only).`,
        pleaseVerify: 'Please verify this contact method.',
        getInTouch: "We'll use this method to contact you.",
        enterSecurityCode: (contactMethod: string) => `Please enter the security code sent to ${contactMethod}. It should arrive within a minute or two.`,
        setAsDefault: 'Set as default',
        yourDefaultContactMethod: "This is your current default contact method. Before you can delete it, you'll need to choose another contact method and click “Set as default”.",
        yourDefaultContactMethodRestrictedSwitch: 'This is your current default contact method. Your company has restricted removing or changing it.',
        removeContactMethod: 'Remove contact method',
        removeAreYouSure: "Are you sure you want to remove this contact method? This action can't be undone.",
        failedNewContact: 'Failed to add this contact method.',
        genericFailureMessages: {
            requestContactMethodValidateCode: 'Failed to send a new security code. Please wait a bit and try again.',
            validateSecondaryLogin: 'Incorrect or invalid security code. Please try again or request a new code.',
            deleteContactMethod: 'Failed to delete contact method. Please reach out to Concierge for help.',
            setDefaultContactMethod: 'Failed to set a new default contact method. Please reach out to Concierge for help.',
            setAlertContactMethod: 'Error updating contact method. Please try again.',
            addContactMethod: 'Failed to add this contact method. Please reach out to Concierge for help.',
            enteredMethodIsAlreadySubmitted: 'This contact method already exists',
            passwordRequired: 'password required.',
            contactMethodRequired: 'Contact method is required',
            invalidContactMethod: 'Invalid contact method',
        },
        newContactMethod: 'New contact method',
        yourContactMethods: 'Your contact methods',
        // @context Badge on the contact method that gets time-sensitive alerts. Alerts are a subset of notifications, so translate “alerts” and “notifications” with different words, and use the same word for “alerts” in every string about them.
        alerts: 'Alerts',
        usedForNotifications: 'Used for notifications',
        // @context Alerts are a subset of notifications, so translate “alerts” and “notifications” with different words, and use the same word for “alerts” in every string about them.
        usedForAlerts: `Used for <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">time-sensitive alerts</a>`,
        // @context Alerts are a subset of notifications, so translate “alerts” and “notifications” with different words, and use the same word for “alerts” in every string about them.
        usedForNotificationsAndAlerts: `Used for notifications and <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">time-sensitive alerts</a>`,
        // @context Menu item that makes this contact method get time-sensitive alerts. Alerts are a subset of notifications, so translate “alerts” and “notifications” with different words, and use the same word for “alerts” in every string about them.
        useForAlerts: 'Use for alerts',
        goBackContactMethods: 'Go back to contact methods',
        integrationServerLogin: {
            title: 'Integrations',
            description: 'This is used for the Integration Server API.',
            removeDescription: "Removing this login will revoke the Integration Server API's access.",
            partnerDescription: ({partnerName}: {partnerName: string}) => `This is used for the ${partnerName} integration.`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `Removing this login will revoke the ${partnerName} integration's access.`,
        },
    },
    // cspell:disable
    pronouns: {
        coCos: 'Co / Cos',
        eEyEmEir: 'E / Ey / Em / Eir',
        faeFaer: 'Fae / Faer',
        heHimHis: 'He / Him / His',
        heHimHisTheyThemTheirs: 'He / Him / His / They / Them / Theirs',
        sheHerHers: 'She / Her / Hers',
        sheHerHersTheyThemTheirs: 'She / Her / Hers / They / Them / Theirs',
        merMers: 'Mer / Mers',
        neNirNirs: 'Ne / Nir / Nirs',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: 'Per / Pers',
        theyThemTheirs: 'They / Them / Theirs',
        thonThons: 'Thon / Thons',
        veVerVis: 'Ve / Ver / Vis',
        viVir: 'Vi / Vir',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Ze / Hir',
        callMeByMyName: 'Call me by my name',
    },
    // cspell:enable
    displayNamePage: {
        headerTitle: 'Display name',
        isShownOnProfile: 'Your display name is shown on your profile.',
        isShownOnMemberProfile: "The display name will appear on the member's profile. Once saved, only the member can edit it.",
    },
    timezonePage: {
        timezone: 'Timezone',
        isShownOnProfile: 'Your timezone is shown on your profile.',
        getLocationAutomatically: 'Automatically determine your location',
    },
    updateRequiredView: {
        updateRequired: 'Update required',
        updateAvailable: 'Update available',
        pleaseInstall: 'Please update to the latest version of New Expensify',
        pleaseInstallExpensifyClassic: 'Please install the latest version of Expensify',
        pleaseRefresh: 'Please refresh this page to get the latest version of Expensify.',
        toGetLatestChanges: 'For mobile, download and install the latest version. For web, refresh your browser.',
        newAppNotAvailable: "Update now and you'll thank us later.",
        refreshPage: 'Refresh page',
    },
    initialSettingsPage: {
        about: 'About',
        aboutPage: {
            description: 'The New Expensify App is built by a community of open-source developers from around the world. Help us build the future of Expensify.',
            appDownloadLinks: 'App download links',
            viewKeyboardShortcuts: 'View keyboard shortcuts',
            viewTheCode: 'View the code',
            viewOpenJobs: 'View open jobs',
            reportABug: 'Report a bug',
            troubleshoot: 'Troubleshoot',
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
            clearCacheAndRestart: 'Clear cache and restart',
            description:
                '<muted-text>Use the tools below to help troubleshoot the Expensify experience. If you encounter any issues, please <concierge-link>submit a bug</concierge-link>.</muted-text>',
            confirmResetDescription: 'All unsent draft messages will be lost, but the rest of your data is safe.',
            resetAndRefresh: 'Reset and refresh',
            clientSideLogging: 'Client side logging',
            noLogsToShare: 'No logs to share',
            useProfiling: 'Use profiling',
            profileTrace: 'Profile trace',
            results: 'Results',
            testingPreferences: 'Testing preferences',
            server: 'Server',
            servers: {
                production: {label: 'Production', description: 'The live environment real users see'},
                staging: {label: 'Staging', description: 'Mirror of production. Used for final validation'},
                qa: {label: 'QA', description: 'Experimental environment used for testing'},
            },
            confirmServerChangeDescription: "Switching to this server will sign you out, and you'll lose any offline changes.",
            serverPinnedDescription: 'This build always talks to one server, so it cannot be changed here.',
            qaAuth: 'QA auth (Cloudflare)',
            qaAuthRunProbe: 'Run probe',
            qaAuthSession: 'QA auth session',
            qaAuthClearSession: 'Clear session',
            qaAuthStatusSuccess: 'Probe succeeded',
            qaAuthStatusReauthRequired: 'Session expired — run again to sign in',
            qaAuthStatusSignInFailed: "Sign-in didn't complete — run again to retry",
            qaAuthStatusError: 'Probe failed',
            forceOffline: 'Force offline',
            simulatePoorConnection: 'Simulate poor internet connection',
            simulateFailingNetworkRequests: 'Simulate failing network requests',
            authenticationStatus: 'Authentication status',
            deviceCredentials: 'Device credentials',
            invalidate: 'Invalidate',
            destroy: 'Destroy',
            maskExportOnyxStateData: 'Mask fragile member data while exporting Onyx state',
            exportOnyxState: 'Export Onyx state',
            importOnyxState: 'Import Onyx state',
            testCrash: 'Test crash',
            resetToOriginalState: 'Reset to original state',
            usingImportedState: 'You are using imported state. Press here to clear it.',
            debugMode: 'Debug mode',
            showBranchNameInTitle: 'Show branch name in browser title',
            hideEnvironmentBadge: 'Hide environment badge',
            betaOverrides: 'Beta overrides',
            betaOverridesDescription:
                'Overrides are local to this device and only affect frontend checks. A beta keeps an override only while it differs from your account betas, so toggling it back removes the override. “Reset all overrides” restores the values from your account. Some betas are gated on the backend too, so those can still fail at the request level.',
            resetAllOverrides: 'Reset all overrides',
            overridden: 'Overridden',
            invalidFile: 'Invalid file',
            invalidFileDescription: 'The file you are trying to import is not valid. Please try again.',
            invalidateWithDelay: 'Invalidate with delay',
            leftHandNavCache: 'Left Hand Nav cache',
            clearleftHandNavCache: 'Clear',
            softKillTheApp: 'Soft kill the app',
            testBusinessBankAccount: 'Test USD business bank account',
            testPersonalBankAccount: 'Test USD personal bank account',
            kill: 'Kill',
            sentryDebug: 'Sentry debug',
            sentrySendDescription: 'Send data to Sentry',
            sentryDebugDescription: 'Log Sentry requests to console',
            sentryHighlightedSpanOps: 'Highlighted span names',
            sentryHighlightedSpanOpsPlaceholder: 'ui.interaction.click, navigation, ui.load',
        },
        security: 'Security',
        signOut: 'Sign out',
        restoreStashed: 'Restore stashed login',
        signOutConfirmationText: "You'll lose any offline changes if you sign out.",
        saveReceiptsConfirmation: {
            title: 'Save your receipts?',
            prompt: ({count}: {count: number}) => ({
                one: "You have 1 receipt still uploading. Sign out now and we'll save it to your photos so you can add it to a new expense later.",
                other: `You have ${count} receipts still uploading. Sign out now and we'll save them to your photos so you can add them to a new expense later.`,
            }),
            confirm: 'Save and sign out',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: 'Save your receipts?',
            prompt: ({count}: {count: number}) => ({
                one: "You have 1 receipt still uploading. Sign out now and we'll save it to your photos so you can add it to a new expense later. You'll lose any other offline changes.",
                other: `You have ${count} receipts still uploading. Sign out now and we'll save them to your photos so you can add them to a new expense later. You'll lose any other offline changes.`,
            }),
            confirm: 'Save and sign out',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `Read the <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Terms of Service</a> and <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacy</a>.`,
        help: 'Help',
        talkToAHuman: 'Talk to a human',
        helpPage: {
            title: 'Help and support',
            description: 'We are here to help you 24/7.',
            talkToAHumanDescription: 'Get help from a real person',
            helpSite: 'Help site',
            helpSiteDescription: 'Articles, tutorials, and more',
            conciergeChat: 'Concierge',
            conciergeChatDescription: 'Your personal AI agent',
            accountManager: 'Account Manager',
            yourAccountManager: 'Your account manager',
            accountManagerDescription: 'Ask questions and get client support',
            partnerManager: 'Partner Manager',
            yourPartnerManager: 'Your partner manager',
            partnerManagerDescription: 'Maximize your partnership and drive referrals',
            accountExecutive: 'Account Executive',
            accountExecutiveDescription: 'Get clients setup successfully',
            guideDescription: 'Your account executive',
            approvedPartnerTeamTitle: 'Meet your Approved! partner team',
            approvedPartnerTeamDescription: 'A dedicated team focused on helping your firm grow, onboard clients faster, and get expert support whenever you need it.',
            moreResources: 'More resources',
        },
        whatIsNew: "What's new",
        accountSettings: 'Account settings',
        account: 'Account',
        general: 'General',
    },
    closeAccountPage: {
        // @context close as a verb, not an adjective
        closeAccount: 'Close account',
        reasonForLeavingPrompt: 'We’d hate to see you go! Would you kindly tell us why, so we can improve?',
        enterMessageHere: 'Enter message here',
        closeAccountWarning: 'Closing your account cannot be undone.',
        closeAccountPermanentlyDeleteData: 'Are you sure you want to delete your account? This will permanently delete any outstanding expenses.',
        enterDefaultContactToConfirm: 'Please enter your default contact method to confirm you wish to close your account. Your default contact method is:',
        enterDefaultContact: 'Enter your default contact method',
        defaultContact: 'Default contact method:',
        enterYourDefaultContactMethod: 'Please enter your default contact method to close your account.',
    },
    mergeAccountsPage: {
        mergeAccount: 'Merge accounts',
        accountDetails: {
            accountToMergeInto: (login: string) => `Enter the account you want to merge into <strong>${login}</strong>.`,
            notReversibleConsent: 'I understand this is not reversible',
        },
        accountValidate: {
            confirmMerge: 'Are you sure you want to merge accounts?',
            mergeIsIrreversible: (login: string) =>
                `Merging your accounts is irreversible. All expenses and reports from <strong>${login}</strong>, including drafts and unreported expenses, will be moved to the account you’re keeping.`,
            enterSecurityCode: (login: string) => `To continue, please enter the security code sent to <strong>${login}</strong>.`,
            errors: {
                incorrectSecurityCode: 'Incorrect or invalid security code. Please try again or request a new code.',
                fallback: 'Something went wrong. Please try again later.',
            },
        },
        mergeSuccess: {
            accountsMerged: 'Accounts merged!',
            description: (from: string, to: string) =>
                `<muted-text><centered-text>You've successfully merged all data from <strong>${from}</strong> into <strong>${to}</strong>. Moving forward, you can use either login for this account.</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: 'We’re working on it',
            limitedSupport: 'We don’t yet support merging accounts on New Expensify. Please take this action on Expensify Classic instead.',
            reachOutForHelp: '<muted-text><centered-text>Feel free to <concierge-link>reach out to Concierge</concierge-link> if you have any questions!</centered-text></muted-text>',
            goToExpensifyClassic: 'Go to Expensify Classic',
        },
        mergePendingDomainAdmin: {
            heading: 'Domain restricted email',
            description: '<muted-text><centered-text>A domain admin has been notified to approve the request to merge accounts.</centered-text></muted-text>',
            gotIt: 'Got it',
        },
        mergeFailureSAMLDomainControlDescription: (email: string) =>
            `<muted-text><centered-text>You can’t merge <strong>${email}</strong> because it’s controlled by <strong>${email.split('@').at(1) ?? ''}</strong>. Please <concierge-link>reach out to Concierge</concierge-link> for assistance.</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email: string) =>
            `<muted-text><centered-text>You can’t merge <strong>${email}</strong> into other accounts because your domain admin has set it as your primary login. Please merge other accounts into it instead.</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email: string) =>
                `<muted-text><centered-text>You can’t merge accounts because <strong>${email}</strong> has two-factor authentication (2FA) enabled. Please disable 2FA for <strong>${email}</strong> and try again.</centered-text></muted-text>`,
            learnMore: 'Learn more about merging accounts.',
        },
        mergeFailureAccountLockedDescription: (email: string) =>
            `<muted-text><centered-text>You can’t merge <strong>${email}</strong> because it’s locked. Please <concierge-link>reach out to Concierge</concierge-link> for assistance.</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email: string, contactMethodLink: string) =>
            `<muted-text><centered-text>You can’t merge accounts because <strong>${email}</strong> doesn’t have an Expensify account. Please <a href="${contactMethodLink}">add it as a contact method</a> instead.</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email: string) =>
            `<muted-text><centered-text>You can’t merge <strong>${email}</strong> into other accounts. Please merge other accounts into it instead.</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email: string) =>
            `<muted-text><centered-text>You can’t merge accounts into <strong>${email}</strong> because this account owns an invoiced billing relationship.</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: 'Try again later',
            description: 'There were too many attempts to merge accounts. Please try again later.',
        },
        mergeFailureUnvalidatedAccount: {
            description: "You can't merge into other accounts because it's not validated. Please validate the account and try again.",
        },
        mergeFailureSelfMerge: {
            description: 'You cannot merge an account into itself.',
        },
        mergeFailureGenericHeading: 'Can’t merge accounts',
    },
    lockAccountPage: {
        reportSuspiciousActivity: 'Report suspicious activity',
        lockAccount: 'Lock account',
        lockMyAccount: 'Lock my account',
        unlockAccount: 'Unlock account',
        pendingUnlockRequest: 'Pending unlock request',
        unlockTitle: 'We’ve received your request',
        unlockDescription: 'We’ll review the account to verify it’s safe to unlock and reach out via Concierge with any questions.',
        findYourSituation: 'Most issues don’t require locking your account! Find your situation below:',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">Lost card or unfamiliar charges</a>: Cancel your card and contact Concierge to dispute unknown transactions.',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">Unauthorized account access</a>: Lock your account below. This blocks new Expensify Card transactions, card orders, and account changes. If you’re a domain admin, this also pauses all domain-wide card activity and admin actions.',
        securityTeamFollowUp: 'Our security team will follow up from <a href="mailto:risk@expensify.com">risk@expensify.com</a> after locking.',
        areYouSure: 'Are you sure you want to lock your Expensify account?',
        onceLocked: 'Once locked, your account will be restricted pending an unlock request and a security review',
    },
    failedToLockAccountPage: {
        failedToLockAccount: 'Failed to lock account',
        failedToLockAccountDescription: `We couldn't lock your account. Please chat with Concierge to resolve this problem.`,
        chatWithConcierge: 'Chat with Concierge',
    },
    unlockAccountPage: {
        accountLocked: 'Account locked',
        yourAccountIsLocked: 'Your account is locked',
        chatToConciergeToUnlock: 'Chat with Concierge to resolve security concerns and unlock your account.',
        chatWithConcierge: 'Chat with Concierge',
    },
    deviceManagementPage: {
        title: 'Device management',
        description:
            'Manage all the devices that you have logged into with your Expensify Account. <a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">Learn more</a>.',
        revoke: 'Revoke',
        unknownDevice: 'Unknown Device',
        signOutAllDevices: 'Sign out on all devices',
        signOutAllDevicesConfirmation: 'You’ll be signed out on all devices, including this one. You’ll need to sign in again to use Expensify.',
        signOutAllDevicesError: 'We couldn’t sign you out on all devices. Please try again.',
        signOutAllDevicesSuccess: 'You’ve been signed out on all devices.',
    },
    twoFactorAuth: {
        headerTitle: 'Two-factor authentication',
        twoFactorAuthEnabled: 'Two-factor authentication enabled',
        whatIsTwoFactorAuth: 'Two-factor authentication (2FA) helps keep your account safe. When logging in, you’ll need to enter a code generated by your preferred authenticator app.',
        disableTwoFactorAuth: 'Disable two-factor authentication',
        explainProcessToRemove: 'To disable two-factor authentication (2FA), please enter a valid code from your authentication app.',
        explainProcessToRemoveWithRecovery: 'To disable two-factor authentication (2FA), please enter a valid recovery code.',
        disabled: 'Two-factor authentication is now disabled',
        downloadCodes: 'Download codes',
        noAuthenticatorApp: 'You’ll no longer require an authenticator app to log into Expensify.',
        stepCodes: 'Recovery codes',
        keepCodesSafe: 'Keep these codes safe!',
        codesLoseAccess: Str.dedent(`
            If you lose access to your authenticator app and don't have these codes, you'll be locked out of your account.<br><br>
            <strong>Note</strong>: Enabling 2FA logs you out of all other sessions.
        `),
        stepVerify: 'Verify',
        scanCode: 'Scan the QR code using your',
        authenticatorApp: 'authenticator app',
        addKey: 'Or add this secret key to your authenticator app:',
        secretKey: 'secret key',
        enterCode: 'Then enter the six-digit code generated from your authenticator app.',
        stepSuccess: 'Finished',
        enabled: 'Two-factor authentication enabled',
        congrats: 'Congrats! Now you’ve got that extra security.',
        copy: 'Copy',
        copyCodes: 'Copy codes',
        disable: 'Disable',
        enableTwoFactorAuth: 'Enable two-factor authentication',
        enable2FA: 'Enable',
        pleaseEnableTwoFactorAuth: 'Please enable two-factor authentication.',
        twoFactorAuthIsRequiredDescription: 'For security purposes, Xero requires two-factor authentication to connect the integration.',
        twoFactorAuthIsRequiredForAdminsHeader: 'Two-factor authentication required',
        twoFactorAuthIsRequiredForAdminsTitle: 'Please enable two-factor authentication',
        twoFactorAuthIsRequiredXero: 'Your Xero accounting connection requires two-factor authentication.',
        twoFactorAuthIsRequiredCompany: 'Your company requires two-factor authentication (2FA).',
        twoFactorAuthCannotDisable: 'Cannot disable 2FA',
        twoFactorAuthRequired: 'Two-factor authentication (2FA) is required for your Xero connection and cannot be disabled.',
        replaceDevice: 'Replace device',
        replaceDeviceTitle: 'Replace two-factor device',
        verifyOldDeviceTitle: 'Verify old device',
        verifyOldDeviceDescription: 'Enter the six-digit code from your current authenticator app to confirm you have access to it.',
        verifyOldDeviceDescriptionWithRecovery: 'Enter a valid recovery code to confirm you have access to your account.',
        verifyNewDeviceTitle: 'Set up new device',
        verifyNewDeviceDescription: 'Scan the QR code with your new device, then enter the code to complete setup.',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: 'Please enter your recovery code',
            incorrectRecoveryCode: 'Incorrect recovery code. Please try again.',
        },
        useRecoveryCode: 'Use recovery code',
        recoveryCode: 'Recovery code',
        use2fa: 'Use two-factor authentication code',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: 'Please enter your two-factor authentication code',
            incorrect2fa: 'Incorrect two-factor authentication code. Please try again.',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: 'Password updated!',
        allSet: 'You’re all set. Keep your new password safe.',
    },
    privateNotes: {
        title: 'Private notes',
        personalNoteMessage: "Keep notes about this chat here. You're the only person who can add, edit, or view these notes.",
        sharedNoteMessage: 'Keep notes about this chat here. Expensify employees and other members on the team.expensify.com domain can view these notes.',
        composerLabel: 'Notes',
        myNote: 'My note',
        error: {
            genericFailureMessage: "Private notes couldn't be saved",
        },
    },
    billingCurrency: {
        error: {
            securityCode: 'Please enter a valid security code',
        },
        securityCode: 'Security code',
        changeBillingCurrency: 'Change billing currency',
        changePaymentCurrency: 'Change payment currency',
        paymentCurrency: 'Payment currency',
        paymentCurrencyDescription: 'Select a standardized currency that all personal expenses should be converted to',
        note: `Note: Changing your payment currency can impact how much you’ll pay for Expensify. Refer to our <a href="${CONST.PRICING}">pricing page</a> for full details.`,
    },
    addDebitCardPage: {
        addADebitCard: 'Add a debit card',
        nameOnCard: 'Name on card',
        debitCardNumber: 'Debit card number',
        expiration: 'Expiration date',
        expirationDate: 'MMYY',
        cvv: 'CVV',
        billingAddress: 'Billing address',
        growlMessageOnSave: 'Your debit card was successfully added',
        expensifyPassword: 'Expensify password',
        error: {
            invalidName: 'Name on card cannot contain tags',
            addressZipCode: 'Please enter a valid zip code',
            debitCardNumber: 'Please enter a valid debit card number',
            expirationDate: 'Please select a valid expiration date',
            securityCode: 'Please enter a valid security code',
            addressStreet: "Please enter a valid billing address that's not a PO box",
            addressState: 'Please select a state',
            addressCity: 'Please enter a city',
            genericFailureMessage: 'An error occurred while adding your card. Please try again.',
            password: 'Please enter your Expensify password',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: 'Add payment card',
        nameOnCard: 'Name on card',
        paymentCardNumber: 'Card number',
        expiration: 'Expiration date',
        expirationDate: 'MM/YY',
        cvv: 'CVV',
        billingAddress: 'Billing address',
        growlMessageOnSave: 'Your payment card was successfully added',
        expensifyPassword: 'Expensify password',
        error: {
            invalidName: 'Name on card cannot contain tags',
            addressZipCode: 'Please enter a valid zip code',
            paymentCardNumber: 'Please enter a valid card number',
            expirationDate: 'Please select a valid expiration date',
            securityCode: 'Please enter a valid security code',
            addressStreet: "Please enter a valid billing address that's not a PO box",
            addressState: 'Please select a state',
            addressCity: 'Please enter a city',
            genericFailureMessage: 'An error occurred while adding your card. Please try again.',
            password: 'Please enter your Expensify password',
        },
    },
    personalCard: {
        addPersonalCard: 'Add personal card',
        addCompanyCard: 'Add company card',
        lookingForCompanyCards: 'Need to add company cards?',
        lookingForCompanyCardsDescription: 'Bring your own cards from 10,000+ banks worldwide.',
        personalCardAdded: 'Personal card added!',
        personalCardAddedDescription: 'Congrats, we’ll begin importing transactions from your card.',
        isPersonalCard: 'Is this a personal card?',
        thisIsPersonalCard: 'This is a personal card',
        thisIsCompanyCard: 'This is a company card',
        askAdmin: 'Ask your admin',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `If so, great! But if it's a <strong>company</strong> card, please ${isAdmin ? 'assign it from your workspace instead.' : 'ask your admin to assign it to you from the workspace instead.'}`,
        bankConnectionError: 'Bank connection issue',
        bankConnectionDescription: 'Please try adding your cards again. Otherwise, you can',
        connectWithPlaid: 'connect via Plaid.',
        brokenConnection: 'Your card connection is broken.',
        fixCard: 'Fix card',
        conciergeBrokenConnection: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Your ${cardName} card connection is broken. <a href="${connectionLink}">Log into your bank</a> to fix the card.`
                : `Your ${cardName} card connection is broken. Log into your bank to fix the card.`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Your ${cardName} connection has been broken for 30 days. <a href="${connectionLink}">Log into your bank</a> to fix it or <a href="${connectionLink}">remove the card</a> if it's no longer in use. You won't lose any submitted expenses if you remove it.`
                : `Your ${cardName} connection has been broken for 30 days. Log into your bank to fix it or remove the card if it's no longer in use. You won't lose any submitted expenses if you remove it.`,
        addAdditionalCards: 'Add additional cards',
        upgradeDescription: 'Need to add more cards? Create a workspace to add additional personal cards or assign company cards to the entire team.',
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
            `<muted-text>This is available on the Collect plan, which is <strong>${formattedPrice}</strong> per member per month.</muted-text>`,
        note: (subscriptionLink: string) =>
            `<muted-text>Create a workspace to access this feature, or <a href="${subscriptionLink}">learn more</a> about our plans and pricing.</muted-text>`,
        workspaceCreated: 'Workspace created',
        newWorkspace: 'You created a workspace!',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>You’re all set to add additional cards. <a href="${subscriptionLink}">View your subscription</a> for more details.</centered-text>`,
    },
    walletPage: {
        balance: 'Balance',
        wiseMoreInfoNeeded: 'More information needed to enable global reimbursements',
        wiseDirectDebitRequired: 'Authorize direct debit to enable global reimbursements',
        paymentMethodsTitle: 'Payment methods',
        setDefaultConfirmation: 'Make default payment method',
        setDefaultSuccess: 'Default payment method set!',
        deleteAccount: 'Delete account',
        deleteConfirmation: 'Are you sure you want to delete this account?',
        editNickname: 'Edit nickname',
        nickname: 'Nickname',
        editNicknameInstruction: 'Give the bank account a nickname that sets it apart from others.',
        wiseOnboarding: {
            confirmationTitle: "Let's double check that everything looks right",
            representative: {
                title: 'We need some details from you',
                description: 'We collect this information so our payment provider can process your international payments.',
                legalFirstName: 'Legal first name',
                legalLastName: 'Legal last name',
                // @context US Social Security Number, not a national ID of the reader's country.
                ssn: 'Social Security Number or ITIN',
                hasNoSSN: "I don't have a social security number or ITIN",
                hasSSN: 'I have a social security number or ITIN',
                idDocument: 'ID verification',
                idDocumentDescription: 'Please upload a government-issued ID. You can add up to 5 files.',
            },
            business: {
                title: 'Enter your business info',
                legalName: 'Legal business name',
                companyRole: 'Your role at the company',
                companyRoleOwner: 'Owner',
                companyRoleDirector: 'Director',
                companyRoleOther: 'Other',
                industryCategories: 'Industry category',
                // Keys are Wise's industry categories, spelled the British way. cspell:ignore DEFENCE JEWELLERY ORGANISATIONS SPECIALISED
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: 'Crop farming',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: 'Growing tobacco, spices, and medicinal plants',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: 'Livestock farming and animal production',
                    FORESTRY_LOGGING: 'Forestry and logging',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: 'Commercial fishing and aquaculture',
                    EXTRACTION_OF_FOSSIL_FUELS: 'Fossil fuel extraction',
                    EXTRACTION_OF_METALS_GOLD_SILVER: 'Metal mining, including gold and silver',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: 'Quarrying of construction and industrial minerals',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: 'Mining of precious stones and specialized minerals',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: 'Food products and prepared meals manufacturing',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: 'Alcoholic beverage and malt manufacturing',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: 'Soft drink and bottled water manufacturing',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: 'Tobacco product manufacturing',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: 'Textile, apparel, and footwear manufacturing',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: 'Fur and leather goods manufacturing',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: 'Wood and wood product manufacturing',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: 'Paper and paper product manufacturing',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: 'Printing and media reproduction',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: 'Chemical and refined petroleum product manufacturing',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: 'Paint, ink, and pigment manufacturing',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: 'Plastic and rubber product manufacturing',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: 'Household, beauty, and agricultural chemicals',
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: 'Pharmaceutical and medicine manufacturing',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: 'Glass product manufacturing and processing',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: 'Ceramic and clay product manufacturing',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: 'Cement, concrete, and stone product manufacturing',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: 'Iron, steel, and non-ferrous metal production',
                    PRODUCTION_OF_PRECIOUS_METALS: 'Precious metal production',
                    PROCESSING_OF_NUCLEAR_FUEL: 'Nuclear fuel processing',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: 'Metal casting and foundries',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: 'Structural metal product manufacturing',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: 'Metal tank, boiler, and steam generator manufacturing',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: 'Weapon, ammunition, and military vehicle manufacturing',
                    METAL_TREATMENT_PRECISION_MACHINING: 'Metal treatment and precision machining',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: 'Tool, hardware, and metal packaging manufacturing',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: 'Computer, electronics, and optical instrument manufacturing',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: 'Jewelry and watch manufacturing',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: 'Electrical equipment and home appliance manufacturing',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: 'General-purpose machinery and mechanical power equipment',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: 'Special-purpose industrial machinery',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: 'Motor vehicle, trailer, and light vehicle manufacturing',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: 'Ship, rail, and aerospace equipment manufacturing',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: 'Furniture, mattress, and cleaning tool manufacturing',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: 'Musical instrument, sports, and leisure goods manufacturing',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: 'Medical and dental instrument and supply manufacturing',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: 'Industrial equipment repair and installation',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: 'Electric power generation and supply',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: 'Gas production, distribution, and trade',
                    STEAM_AIR_CONDITIONING_SUPPLY: 'Steam and air conditioning supply',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: 'Water supply, sewerage, and waste management',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: 'Building development and construction',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: 'Civil engineering and infrastructure construction',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: 'Electrical, plumbing, and other building installation',
                    BUILDING_COMPLETION_FINISHING_TRADES: 'Building finishing trades',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: 'Roofing, scaffolding, and other specialty construction',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: 'Vehicle sales, parts, and repair',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: 'Wholesale of pharmaceuticals and medical supplies',
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: 'Wholesale of watches and jewelry',
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: 'Wholesale of industrial fuels and chemicals',
                    WHOLESALE_OF_METALS_METAL_ORES: 'Wholesale of metals and metal ores',
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: 'Commission agents and trade intermediaries',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: 'Wholesale of fresh and perishable foods',
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: 'Wholesale of crops, seeds, and flowers',
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: 'Wholesale of livestock and animal by-products',
                    WHOLESALE_OF_TEXTILES_CLOTHING: 'Wholesale of textiles and clothing',
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: 'Wholesale of juices, tea, coffee, and spices',
                    WHOLESALE_OF_ALCOHOL: 'Wholesale of alcohol',
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: 'Wholesale of food, beverages, and tobacco',
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: 'Wholesale of electronics and household goods',
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: 'Wholesale of industrial and agricultural machinery',
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: 'Wholesale of building and plumbing supplies',
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: 'General and other wholesale',
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: 'Grocery stores, supermarkets, and specialty food retail',
                    ALCOHOL_TOBACCO_RETAIL: 'Alcohol and tobacco retail',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: 'Watch and jewelry retail',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: 'Art, antiques, and specialty goods retail',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: 'Pharmacies and health and beauty retail',
                    AUTOMOTIVE_FUEL_RETAIL: 'Gas stations and fuel retail',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: 'Electronics retail',
                    RETAIL_OF_HOME_GARDEN_DIY: 'Home, garden, and hardware retail',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: 'Book, sports, and recreational goods retail',
                    RETAIL_OF_CLOTHING_FOOTWEAR: 'Clothing and footwear retail',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: 'E-commerce and direct-to-consumer retail',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: 'Public transit',
                    PRIVATE_AVIATION_CHARTER_SERVICES: 'Private aviation and charter flights',
                    TAXIS_PRIVATE_HIRE_VEHICLES: 'Taxis and ride services',
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: 'Freight transport and logistics',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: 'Space transport and satellite launches',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: 'Warehousing, cargo handling, and transport support',
                    POSTAL_COURIER_SERVICES: 'Postal and courier services',
                    HOTELS_SHORT_STAY_ACCOMMODATION: 'Hotels and short-term lodging',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: 'Restaurants, catering, and bars',
                    MEDIA_CONTENT_PUBLISHING: 'Media and content publishing',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: 'Software development and publishing',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: 'Film, radio, TV, and music production',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: 'Telecommunications',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'IT consulting and technical support',
                    DATA_HOSTING_WEB_PORTALS: 'Data hosting and web portals',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: 'News agencies and information services',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: 'Banking, lending, and financial intermediation',
                    HOLDING_COMPANIES: 'Holding companies',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: 'Investment funds, brokerage, and asset management',
                    INSURANCE_REINSURANCE: 'Insurance and reinsurance',
                    PENSION_FUNDING_RETIREMENT_SERVICES: 'Pension and retirement services',
                    REAL_ESTATE_OWNERSHIP_LETTING: 'Real estate ownership and rental',
                    REAL_ESTATE_AGENCIES: 'Real estate agencies',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: 'Property management',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: 'Legal, accounting, and consulting services',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: 'Architecture, engineering, and technical consulting',
                    BUSINESS_STRATEGY_MANAGEMENT: 'Business strategy and management',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: 'Market research and public relations',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: 'Advertising, design, and photography',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: 'Scientific research and development',
                    TRANSLATION_INTERPRETATION_SERVICES: 'Translation and interpretation',
                    VETERINARY_SERVICES: 'Veterinary services',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: 'Vehicle and transport equipment leasing',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: 'Intellectual property licensing',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: 'Industrial, construction, and office equipment leasing',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: 'Consumer and household goods rental',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: 'Recruitment and staffing',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: 'Security and investigation services',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: 'Business process and administrative support',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: 'Call centers and debt collection',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: 'Conferences, exhibitions, and trade shows',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: 'Travel agencies and tour operators',
                    FACILITIES_MANAGEMENT_CLEANING: 'Facilities management and cleaning',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: 'Public administration and defense',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: 'Justice, public safety, and social security',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: 'Schools, colleges, and universities',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: 'Training and educational support',
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: 'Hospitals and medical practices',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: 'Residential care and nursing homes',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: 'Social work, childcare, and community services',
                    GAMBLING_AND_BETTING_ACTIVITIES: 'Gambling and betting',
                    ARTISTIC_CREATION_VENUES: 'Arts and art venues',
                    PERFORMING_ARTS: 'Performing arts',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: 'Museums, heritage sites, and nature reserves',
                    THEME_PARKS_LEISURE_ATTRACTIONS: 'Theme parks and attractions',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: 'Professional sports teams and athletes',
                    SPORTS_FACILITIES_FITNESS_CENTRES: 'Sports facilities and gyms',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: 'Business, professional, and labor associations',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: 'Religious organizations',
                    POLITICAL_ORGANISATIONS_ADVOCACY: 'Political and advocacy organizations',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: 'Computer, electronics, and personal goods repair',
                    FUNERAL_CARE_RELATED_ACTIVITIES: 'Funeral services',
                    WELLBEING_PERSONAL_SERVICES: 'Wellness and personal services',
                    HAIRDRESSING_BEAUTY_TREATMENT: 'Hair and beauty salons',
                    LAUNDRY_DRY_CLEANING_SERVICES: 'Laundry and dry cleaning',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: 'Watch, clock, and jewelry repair',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: 'Households employing domestic staff',
                    RESIDENTS_PROPERTY_MANAGEMENT: "Residents' associations",
                    DIPLOMATIC_BODIES: 'Embassies and international organizations',
                },
                description: 'Business description',
                descriptionHint: 'Briefly describe what your company does.',
            },
            sourceOfWealth: {
                label: "Where does your company's money come from?",
                description: 'Our payments partner needs to verify any sources of wealth. Select all that apply.',
                options: {
                    REVENUE: 'Business revenue',
                    PERSONAL_FUNDING: 'Personal funding',
                    BUSINESS_LOAN: 'Business loan',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Funding & shareholder investments',
                    INVESTMENT_INCOME: 'Investment income',
                    DONATIONS: 'Donations',
                    GRANTS: 'Grants',
                    LEGAL: 'Legal settlement',
                },
            },
            sourceOfFunds: {
                label: 'Which sources fund your daily operations?',
                description: 'Our payments partner needs to know which sources fund your operations. Select all that apply.',
            },
            sourceOfWealthProof: {
                title: 'Source of wealth documents',
                description: 'Upload the required documents for each source listed below.',
                hints: {
                    REVENUE: 'Upload a tax return, audited financial statements, or business bank statements.',
                    PERSONAL_FUNDING: 'Upload a personal tax declaration, savings or bank statements, or payslips.',
                    BUSINESS_LOAN: 'Upload a loan agreement and a bank statement.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Upload an equity agreement, subscription agreement, or share sale certificate, plus a bank statement.',
                    INVESTMENT_INCOME: 'Upload a personal investment statement, share sale certificate, or asset sale agreement, plus a bank statement.',
                    DONATIONS: 'Upload a donation receipt, written confirmation, or contract, plus a bank statement.',
                    GRANTS: 'Upload a grant approval letter, written confirmation, or contract, plus a bank statement.',
                    LEGAL: 'Upload a contract, written confirmation, or asset sale agreement.',
                },
                bankStatementHints: {
                    REVENUE: 'Must show the revenue received.',
                    PERSONAL_FUNDING: 'Must show the funds you put in.',
                    BUSINESS_LOAN: 'Must show the loan funds received.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Must show the investment funds received.',
                    INVESTMENT_INCOME: 'Must show the investment income received.',
                    DONATIONS: 'Must show the donation received.',
                    GRANTS: 'Must show the grant funds received.',
                    LEGAL: 'Must show the settlement funds received.',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: 'Upload tax return',
                    AUDITED_FINANCIAL_STATEMENTS: 'Upload audited financial statements',
                    BANK_STATEMENT: 'Upload bank statement',
                    E_COMMERCE_STATEMENTS: 'Upload e-commerce statements',
                    INVOICES: 'Upload invoices',
                    CONTRACTS: 'Upload contracts',
                    PERSONAL_TAX_DECLARATION: 'Upload personal tax declaration',
                    SAVINGS_STATEMENT: 'Upload savings statement',
                    PAYSLIP: 'Upload payslip',
                    PERSONAL_LOAN_AGREEMENT: 'Upload personal loan agreement',
                    PERSONAL_INVESTMENT: 'Upload personal investment statement',
                    ASSET_SALE_AGREEMENT: 'Upload asset sale agreement',
                    LOAN_AGREEMENT: 'Upload loan agreement',
                    EQUITY_AGREEMENT: 'Upload equity agreement',
                    SUBSCRIPTION_AGREEMENT: 'Upload subscription agreement',
                    SHARE_SALE_CERTIFICATE: 'Upload share sale certificate',
                    DONATION_RECEIPTS: 'Upload donation receipts',
                    WRITTEN_CONFIRMATION: 'Upload written confirmation',
                    GRANT_APPROVAL_LETTER: 'Upload grant approval letter',
                },
                documentTypes: {
                    TAX_DOCUMENTS: 'Tax return',
                    AUDITED_FINANCIAL_STATEMENTS: 'Audited financial statements',
                    BANK_STATEMENT: 'Bank statement',
                    E_COMMERCE_STATEMENTS: 'E-commerce statements',
                    INVOICES: 'Invoices',
                    CONTRACTS: 'Contracts',
                    PERSONAL_TAX_DECLARATION: 'Personal tax declaration',
                    SAVINGS_STATEMENT: 'Savings statement',
                    PAYSLIP: 'Payslip',
                    PERSONAL_LOAN_AGREEMENT: 'Personal loan agreement',
                    PERSONAL_INVESTMENT: 'Personal investment statement',
                    ASSET_SALE_AGREEMENT: 'Asset sale agreement',
                    LOAN_AGREEMENT: 'Loan agreement',
                    EQUITY_AGREEMENT: 'Equity agreement',
                    SUBSCRIPTION_AGREEMENT: 'Subscription agreement',
                    SHARE_SALE_CERTIFICATE: 'Share sale certificate',
                    DONATION_RECEIPTS: 'Donation receipts',
                    WRITTEN_CONFIRMATION: 'Written confirmation',
                    GRANT_APPROVAL_LETTER: 'Grant approval letter',
                },
            },
            terms: {
                title: 'Accept terms',
                subtitle: 'To process your global reimbursements, Expensify partners with Wise. Please accept the terms below.',
                certify: "I certify that the information I've provided is true and accurate.",
                expensifyTerms: `I agree to the Expensify <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">terms and conditions</a> and <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">privacy policy</a>.`,
                expensifyTermsAccessibilityLabel: 'I agree to the Expensify terms and conditions and privacy policy.',
                wiseTerms: `<strong>By clicking Confirm</strong>, I authorize Wise to process my transfers and agree to Wise’s <a href="${CONST.WISE.TERMS_URL}">Terms of Use</a>, consent to receive electronic records as outlined in Wise’s <a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">Electronic Communications Policy</a>, and <a href="${CONST.WISE.PRIVACY_URL}">Privacy Policy</a>.`,
                wiseTermsAccessibilityLabel:
                    'By clicking Confirm, I authorize Wise to process my transfers and agree to Wise’s Terms of Use, consent to receive electronic records as outlined in Wise’s Electronic Communications Policy, and Privacy Policy.',
                error: 'Please accept all of the terms to continue.',
            },
            moreInfoNeeded: {
                headerTitle: 'More info needed',
                title: 'Verify additional info',
                subtitle: 'Our payments partner needs more info directly. This should only take a couple of minutes.',
            },
            kycReviewError: {
                title: 'Verification issue',
                description: "Something went wrong on our payments partner's side. Please try again.",
            },
            directDebitRequired: {
                headerTitle: 'Authorize direct debit',
                title: 'Authorize direct debit',
                subtitle: 'Our payments partner needs your permission to debit this bank account when you pay global reimbursements. This should only take a minute.',
                authorizationFailed: "We couldn't confirm that authorization for this bank account. Please try again.",
                redirectingHeading: 'One more step',
                redirectingDescription: "Next, you'll authorize our payments partner to debit this bank account when you pay global reimbursements.",
            },
            inReview: {
                title: 'In review',
                heading: "We got what we need.\nYou'll hear from us!",
                description: "Most reviews take one to two days. We'll message you with an update.",
                chatWithConcierge: 'Chat with Concierge',
            },
            approved: {
                title: 'Account approved',
                heading: 'Approved to pay worldwide',
                description: 'Pay members wherever they are.',
            },
            unsupportedIndustry: {
                heading: "This industry isn't supported",
                description: "Our payments partner doesn't usually support this industry. Chat with Concierge and we'll ask if an exception is possible.",
            },
            rejected: {
                title: 'Bank account rejected',
                heading: 'Our partner rejected your bank account',
                description: 'Chat with Concierge for more information.',
            },
        },
        wiseSetupRow: {
            inProgress: {message: 'Global reimbursements setup in progress.'},
            inReview: {message: 'Global reimbursements setup in review.', action: 'Check status'},
        },
        wiseGlobalReimbursementsIntro: {
            headerTitle: 'Global reimbursements',
            title: 'Set up global reimbursements?',
            subtitle: 'Pay members worldwide in their local currency.',
            payingReportSubtitle: 'The company and employee bank accounts use different currencies.',
            payingMultipleReportsSubtitle: 'None of these reports could be paid because the company and employee bank accounts use different currencies.',
            getStarted: 'Get started',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `Pay with x${lastFour}` : 'Pay with bank account'),
            description: 'These reports weren’t paid with the bank account because they require global reimbursements. Get started with the process below.',
        },
        wiseGlobalReimbursementsBanner: {
            title: 'Pay people worldwide',
            subtitle: 'Enable global reimbursements on your USD account.',
        },
        globalReimbursementsEnabled: 'Global reimbursements enabled',
        deleteCard: 'Delete card',
        deleteCardConfirmation:
            'All unsubmitted card transactions, including those on open reports, will be removed. Are you sure you want to delete this card? You cannot undo this action.',
        error: {
            notOwnerOfBankAccount: 'An error occurred while setting this bank account as your default payment method',
            invalidBankAccount: 'This bank account is temporarily suspended',
            notOwnerOfFund: 'An error occurred while setting this card as your default payment method',
            setDefaultFailure: 'Something went wrong. Please chat with Concierge for further assistance.',
        },
        addBankAccountFailure: 'An unexpected error occurred while trying to add your bank account. Please try again.',
        getPaidFaster: 'Get paid faster',
        addPaymentMethod: 'Add a payment method to send and receive payments directly in the app.',
        getPaidBackFaster: 'Get paid back faster',
        secureAccessToYourMoney: 'Secure access to your money',
        receiveMoney: 'Receive money in your local currency',
        expensifyWallet: 'Expensify Wallet (Beta)',
        sendAndReceiveMoney: 'Send and receive money with friends. US bank accounts only.',
        enableWallet: 'Enable wallet',
        addBankAccountToSendAndReceive: 'Add a bank account to make or receive payments.',
        addDebitOrCreditCard: 'Add debit or credit card',
        cardInactive: 'Inactive',
        cardLastSynced: (relativeDate: string) => `Synced ${relativeDate}`,
        cardNeverSynced: 'Never synced',
        cardStatus: {
            active: 'Active',
            inactive: 'Inactive',
            pending: 'Pending',
            fixConnection: 'Please fix this connection',
            fixConnectionIn: (companyCardsRoute: string) => `Please fix this connection in <a href="${companyCardsRoute}">company cards</a>`,
            askAdminToFixConnection: 'Please ask an admin to fix this connection',
            reconnectBank: 'Your bank connection needs to be re-authenticated',
        },
        bankAccountStatus: {
            active: 'Active',
            incomplete: 'Incomplete',
            pending: 'Pending',
            verifying: 'Verifying',
            reviewingDocumentation: "We're reviewing your documentation",
            finishAddingBankAccount: 'Finish adding bank account',
            finish: 'Finish',
            confirmTestTransactions: 'Please confirm test transactions',
            accountRequiresAttention: 'This account requires attention',
            unlock: 'Unlock',
            plaidBrokenReconnect: 'Fix your Plaid connection for a more accurate Expensify Card limit',
            plaidConnectForLimit: 'Connect to Plaid for a more accurate Expensify Card limit',
            connect: 'Connect',
            debitBlocked: 'Your bank blocked test transactions to this account',
            insufficientFunds: 'Test transactions failed due to insufficient funds',
            validationFailedFallback: 'Your bank blocked test transactions to this account. <concierge-link>Contact Concierge</concierge-link>',
        },
        linkPlaid: {
            title: 'Connect to Plaid',
            successHeading: 'Successful connection',
            successDescription: 'Thanks for connecting to Plaid!',
            failureHeading: 'Unsuccessful connection',
            failureDescription: '<muted-text>Please try again or <concierge-link>reach out to Concierge</concierge-link>.</muted-text>',
            wrongAccountHeading: 'Wrong bank account',
            wrongAccountDescription: 'Please select the matching bank account in Plaid.',
        },
        fixBankAccount: {
            title: 'Fix bank account',
            debitBlockedBody:
                "Your bank blocked the test transactions to this account.<br/><br/>Please have them whitelist Expensify's ACH IDs:<bullet-list><bullet-item aria-label='1 2 7 0 2 3 9 4 5 0'>1270239450</bullet-item><bullet-item aria-label='2 2 7 0 2 3 9 4 5 0'>2270239450</bullet-item><bullet-item aria-label='4 2 7 0 2 3 9 4 5 0'>4270239450</bullet-item></bullet-list>Then, resend the test transactions below.",
            insufficientFundsBody: 'Test transactions failed due to insufficient funds. Once funds are available, use the button below.',
            resendButton: 'Resend transactions',
            successTitle: 'Transactions sent!',
            successBody: 'Check your bank account in the next 1-2 business days.',
            successButton: 'Got it',
        },
        assignedCards: 'Cards',
        assignedCardsDescription: 'Transactions from assigned cards sync automatically.',
        addVirtualCardPersonalDetails: {
            subtitle: 'Please enter your personal details to start using your card',
            cta: 'Add details',
        },
        expensifyCard: 'Expensify Card',
        walletActivationPending: "We're reviewing your information. Please check back in a few minutes!",
        walletActivationFailed: "Unfortunately, your wallet can't be enabled at this time. Please chat with Concierge for further assistance.",
        addYourBankAccount: 'Add your bank account',
        addBankAccountBody: "Let's connect your bank account to Expensify so it’s easier than ever to send and receive payments directly in the app.",
        chooseYourBankAccount: 'Choose your bank account',
        chooseAccountBody: 'Make sure that you select the right one.',
        confirmYourBankAccount: 'Confirm your bank account',
        personalBankAccounts: 'Personal bank accounts',
        businessBankAccounts: 'Business bank accounts',
        shareBankAccount: 'Share bank account',
        bankAccountShared: 'Bank account shared',
        shareBankAccountTitle: 'Select the admins to share this bank account with:',
        shareBankAccountSuccess: 'Bank account shared!',
        shareBankAccountSuccessDescription: 'The selected admins will receive a confirmation message from Concierge.',
        shareBankAccountFailure: 'An unexpected error occurred while trying to share bank account. Please try again.',
        shareBankAccountEmptyTitle: 'No admins available',
        shareBankAccountEmptyDescription: 'There are no workspace admins you can share this bank account with.',
        shareBankAccountNoAdminsSelected: 'Please select an admin before continuing',
        unshareBankAccount: 'Unshare bank account',
        unshareBankAccountDescription: 'Everyone below has access to this bank account. You can remove access at any point. We’ll still complete any payments in process.',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) => `${admin} will lose access to this business bank account. We’ll still complete any payments in process.`,
        reachOutForHelp: 'It’s being used with the Expensify Card. <concierge-link>Reach out to Concierge</concierge-link> if you need to unshare it.',
        unshareErrorModalTitle: `Can't unshare bank account`,
        travelCVV: {
            title: 'Travel CVV',
            subtitle: 'Use this when booking travel',
            description: "Use this card for your Expensify Travel bookings. It'll show as “Travel Card” at checkout.",
        },
        chaseAccountNumberDifferent: 'Why is my account number different?',
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `Add card to ${walletName}`,
        appleWallet: 'Apple Wallet',
        googleWallet: 'Google Wallet',
        digitalWallet: 'digital wallet',
        digitalWalletCapitalized: 'Digital wallet',
        approvalNeeded: ({walletName}: {walletName: string}) => `${walletName} card addition needs your approval`,
        review: 'Review',
        confirmHeading: 'Confirm your request',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) =>
            `Do you want to add your Expensify Card (ending in ${lastFourDigits}) to your ${walletName}?`,
        deny: 'Deny',
        confirm: 'Confirm',
        verifyTitle: "Let's verify it's you",
        enterSecurityCode: (contactMethod: string) => `Please enter the security code sent to ${contactMethod} to confirm this request. It should arrive within a minute or two.`,
        successHeading: 'Success!',
        successDescription: ({walletName}: {walletName: string}) => `Your card is now active to use in your ${walletName}.`,
        deniedHeading: 'Request denied',
        deniedDescription: ({walletName}: {walletName: string}) => `Your card has not been added to your ${walletName}.`,
    },
    cardPage: {
        expensifyCard: 'Expensify Card',
        expensifyTravelCard: 'Expensify Travel Card',
        availableSpend: 'Remaining limit',
        smartLimit: {
            name: 'Smart limit',
            title: (formattedLimit: string) => `You can spend up to ${formattedLimit} on this card, and the limit will reset as your submitted expenses are approved.`,
        },
        fixedLimit: {
            name: 'Fixed limit',
            title: (formattedLimit: string) => `You can spend up to ${formattedLimit} on this card, and then it will deactivate.`,
        },
        monthlyLimit: {
            name: 'Monthly limit',
            title: (formattedLimit: string) => `You can spend up to ${formattedLimit} on this card per month. The limit will reset on the 1st day of each calendar month.`,
        },
        virtualCardNumber: 'Virtual card number',
        travelCardCvv: 'Travel card CVV',
        physicalCardNumber: 'Physical card number',
        physicalCardPin: 'PIN',
        getPhysicalCard: 'Get physical card',
        reportFraud: 'Report virtual card fraud',
        reportTravelFraud: 'Report travel card fraud',
        spendRules: 'Spend rules',
        editSpendRules: 'Edit spend rules',
        reviewTransaction: 'Review transaction',
        suspiciousBannerTitle: 'Suspicious transaction',
        suspiciousBannerDescription: 'We noticed suspicious transactions on your card. Tap below to review.',
        cardLocked: "Your card is temporarily locked while our team reviews your company's account.",
        markTransactionsAsReimbursable: 'Mark transactions as reimbursable',
        markTransactionsDescription: 'When enabled, transactions imported from this card are marked as reimbursable by default.',
        csvCardDescription: 'CSV Import',
        cardDetails: {
            cardNumber: 'Virtual card number',
            expiration: 'Expiration',
            cvv: 'CVV',
            address: 'Address',
            reveal: 'Reveal',
            revealDetails: 'Reveal details',
            revealCvv: 'Reveal CVV',
            copyCardNumber: 'Copy card number',
            copyCvv: 'Copy CVV',
            updateAddress: 'Update address',
        },
        cardAddedToWallet: ({platform}: {platform: 'Google' | 'Apple'}) => `Added to ${platform} Wallet`,
        cardAddedToWalletPage: {
            title: "You're all set!",
            description: 'Your card has been added to Apple Wallet.',
            firstSupportingText: 'Apple Pay is an easier way to pay in shops, in apps, and online with your iPhone, Apple Watch, iPad, and Mac.',
            secondSupportingText: 'Use Apple Pay wherever you see these\nsymbols.',
            applePayMark: 'Apple Pay',
            contactlessMark: 'Contactless payment',
            buttonText: 'Got it',
        },
        cardDetailsLoadingFailure: 'An error occurred while loading the card details. Please check your internet connection and try again.',
        validateCardTitle: "Let's make sure it's you",
        enterSecurityCode: (contactMethod: string) => `Please enter the security code sent to ${contactMethod} to view your card details. It should arrive within a minute or two.`,
        unexpectedError: 'There was an error trying to get your Expensify card details. Please try again.',
        cardFraudAlert: {
            confirmButtonText: 'Yes, I do',
            reportFraudButtonText: "No, it wasn't me",
            clearedMessage: ({cardLastFour}: {cardLastFour: string}) => `cleared the suspicious activity and reactivated card x${cardLastFour}. All set to keep expensing!`,
            deactivatedMessage: ({cardLastFour}: {cardLastFour: string}) => `deactivated the card ending in ${cardLastFour}`,
            alertMessage: ({cardLastFour, amount, merchant, date}: {cardLastFour: string; amount: string; merchant: string; date: string}) =>
                `identified suspicious activity on card ending in ${cardLastFour}. Do you recognize this charge?\n\n${amount} for ${merchant} - ${date}`,
        },
        setYourPin: 'Set the PIN for your card.',
        confirmYourPin: 'Enter your PIN again to confirm.',
        changeYourPin: 'Enter a new PIN for your card.',
        confirmYourChangedPin: 'Confirm your new PIN.',
        pinMustBeFourDigits: 'PIN must be exactly 4 digits.',
        invalidPin: 'Please choose a more secure PIN.',
        pinMismatch: 'PINs do not match. Please try again.',
        revealPin: 'Reveal PIN',
        hidePin: 'Hide PIN',
        pin: 'PIN',
        pinChanged: 'PIN changed!',
        pinChangedHeader: 'PIN changed',
        pinChangedDescription: "You're all set to use your PIN now.",
        cardUnblocked: 'Card unblocked!',
        cardUnblockedDescription: 'You may be prompted to insert your card into the reader the next time you make a purchase.',
        pinBlocked: 'Your card was blocked due to incorrect PIN entries.',
        unblock: 'Unblock',
        unblockCard: 'Unblock card',
        changePin: 'Change PIN',
        changePinAtATM: 'Change your PIN at any ATM',
        changePinAtATMDescription: 'This is required in your region. <concierge-link>Reach out to Concierge</concierge-link> if you have any questions.',
        freezeCard: 'Freeze card',
        unfreeze: 'Unfreeze',
        unfreezeCard: 'Unfreeze card',
        askToUnfreeze: 'Ask to unfreeze',
        freezeDescription: 'A frozen card cannot be used for purchases and transactions. You can unfreeze it at any time.',
        unfreezeDescription: "Unfreezing this card will start allowing purchases and transactions again. Only proceed if you're sure the card is safe to use.",
        frozen: 'Frozen',
        youFroze: ({date}: {date: string}) => `You froze this card on ${date}.`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person} froze this card on ${date}.`,
        frozenByAdminPrefix: ({date}: {date: string}) => `This card was frozen on ${date} by `,
        frozenByAdminNeedsUnfreezePrefix: 'This card was frozen by ',
        frozenByAdminNeedsUnfreezeSuffix: '. Please contact an admin to unfreeze it.',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `This card was frozen by ${person}. Please contact an admin to unfreeze it.`,
    },
    workflowsPage: {
        workflowTitle: 'Spend',
        workflowDescription: 'Configure a workflow from the moment spend occurs, including approval and payment.',
        submissionFrequency: 'Submissions',
        submissionFrequencyDescription: 'Choose a custom schedule for submitting expenses.',
        submissionFrequencyDateOfMonth: 'Date of month',
        submitFrequency: 'Submit frequency',
        submitOn: 'Submit on',
        dayOfTheWeek: 'Day of the week',
        dayOfTheMonth: 'Day of the month',
        firstSubmission: 'First submission',
        secondSubmission: 'Second submission',
        submissionDatesOrderError: 'The first submission date must be before the second submission date',
        daysOfWeek: {
            monday: 'Monday',
            tuesday: 'Tuesday',
            wednesday: 'Wednesday',
            thursday: 'Thursday',
            friday: 'Friday',
            saturday: 'Saturday',
            sunday: 'Sunday',
        },
        frequencySummary: {
            weekly: {
                monday: 'Weekly on Mondays',
                tuesday: 'Weekly on Tuesdays',
                wednesday: 'Weekly on Wednesdays',
                thursday: 'Weekly on Thursdays',
                friday: 'Weekly on Fridays',
                saturday: 'Weekly on Saturdays',
                sunday: 'Weekly on Sundays',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `Twice a month on the ${firstDay} and ${secondDay}`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `Twice a month on the ${firstDay} and the last day`,
            monthly: ({day}: {day: string}) => `Monthly on the ${day}`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: 'Monthly on the last day',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: 'Monthly on the last business day',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'Monthly on the last Monday',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'Monthly on the last Tuesday',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'Monthly on the last Wednesday',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'Monthly on the last Thursday',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'Monthly on the last Friday',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'Monthly on the last Saturday',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'Monthly on the last Sunday',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: "Expenses are submitted as soon as they're created",
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Reports are submitted after two days with no expenses',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Reports stay in draft until a member submits them',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Expenses submit immediately after creation.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) =>
                `Reports submit automatically each day, based on the <a href="${timezoneLink}">workspace timezone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Reports submit automatically each week, based on the <a href="${timezoneLink}">workspace timezone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Reports submit automatically twice a month, based on the <a href="${timezoneLink}">workspace timezone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Reports submit automatically each month, based on the <a href="${timezoneLink}">workspace timezone</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Reports submit after two full days with no new expenses.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Reports stay in draft until a member submits them.',
        },
        disableApprovalPromptDescription: 'Disabling approvals will erase all existing approval workflows.',
        addApprovalsTitle: 'Approvals',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `expenses from ${members}, and the approver is ${approvers}`,
        addApprovalButton: 'Add approval workflow',
        loadMoreWorkflows: ({count}: {count: number}) => `Load ${count} more`,
        editWorkflowAction: 'Edit',
        findWorkflow: 'Find workflow',
        addApprovalTip: 'This default workflow applies to all members, unless a more specific workflow exists.',
        approver: 'Approver',
        addApprovalsDescription: 'Require additional approval before authorizing a payment.',
        configureViaProvider: ({provider}: {provider: string}) => `Configure via ${provider}.`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) =>
            `Approvals are managed by your ${provider} integration. To update your approval workflow, head to your ${provider} connection settings.`,
        goToProviderSettings: ({provider}: {provider: string}) => `Go to ${provider} settings`,
        approverFromProvider: ({provider}: {provider: string}) => `from ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `If report is over ${amount}`,
        finalApprover: 'Final approver',
        approvalForkTooltip: "There's a problem with this workflow. Click to view.",
        manager: 'Manager',
        makeOrTrackPaymentsTitle: 'Payments',
        makeOrTrackPaymentsDescription: 'Add an authorized payer for payments made in Expensify or track payments made elsewhere.',
        collectEmployeeBankDetails: 'Collect bank account details',
        collectEmployeeBankDetailsDescription: 'Gather bank details from workspace members, so you can reimburse them outside of Expensify.',
        disablePaymentsTitle: 'Disable payments?',
        disablePaymentsPrompt: 'This will remove all of your payment settings.',
        businessBankAccountCountries: 'Business bank account countries',
        businessBankAccountCountriesDescription: 'Employees in these countries provide local transfer details. Everyone else provides international wire details.',
        businessBankAccountCountriesError: 'Your reimbursement countries update failed. Please try again.',
        customApprovalWorkflowEnabled:
            '<muted-text-label>A custom approval workflow is enabled on this workspace. To review or change this workflow, please reach out to your <account-manager-link>Account Manager</account-manager-link> or <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            '<muted-text-label>A custom approval workflow is enabled on this workspace. To review or change this workflow, please reach out to <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        editor: {
            submissionFrequency: 'Choose how long Expensify should wait before sharing error-free spend.',
        },
        frequencyDescription: 'Choose how often you’d like expenses to submit automatically, or make it manual',
        frequencies: {
            instant: 'Instantly',
            weekly: 'Weekly',
            monthly: 'Monthly',
            twiceAMonth: 'Twice a month',
            byTrip: 'By trip',
            manually: 'Manually',
            daily: 'Daily',
            lastDayOfMonth: 'Last day of the month',
            lastBusinessDayOfMonth: 'Last business day of the month',
            lastMondayOfMonth: 'Last Monday',
            lastTuesdayOfMonth: 'Last Tuesday',
            lastWednesdayOfMonth: 'Last Wednesday',
            lastThursdayOfMonth: 'Last Thursday',
            lastFridayOfMonth: 'Last Friday',
            lastSaturdayOfMonth: 'Last Saturday',
            lastSundayOfMonth: 'Last Sunday',
            ordinals: {
                /* eslint-disable hosted/naming-convention */
                '1': 'First',
                '2': 'Second',
                '3': 'Third',
                '4': 'Fourth',
                '5': 'Fifth',
                '6': 'Sixth',
                '7': 'Seventh',
                '8': 'Eighth',
                '9': 'Ninth',
                '10': 'Tenth',
                /* eslint-enable hosted/naming-convention */
            },
        },
        approverInMultipleWorkflows: 'This member already belongs to another approval workflow. Any updates here will reflect there too.',
        approverNotWorkspaceMember: 'This approver is no longer a workspace member. Choose a new approver or delete this workflow.',
        defaultWorkflowApproverNotWorkspaceMember: 'This approver is no longer a workspace member. Choose a new approver.',
        overLimitAmountBelowPreviousApprover: 'Enter a report total at least as high as the previous approver’s.',
        overLimitAmountAboveNextApprover: 'Enter a report total no higher than the next approver’s.',
        approverCircularReference: (name1: string, name2: string) =>
            `<strong>${name1}</strong> already approves reports to <strong>${name2}</strong>. Please choose a different approver to avoid a circular workflow.`,
        emptyContent: {
            title: 'No members to display',
            expensesFromSubtitle: 'All workspace members already belong to an existing approval workflow.',
            approverSubtitle: 'All approvers belong to an existing workflow.',
            bulkApproverSubtitle: 'No approvers match the criteria for selected reports.',
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: "Submission frequency couldn't be changed. Please try again or contact support.",
    },
    workflowsCurrencyConversionFeesPage: {
        title: 'Currency conversion fees',
        subtitle: 'When reimbursing in a different currency, conversion fees may apply. Select who will pay the fees below. This only applies to cross-border conversions.',
        companyPays: 'Company pays',
        employeePays: 'Employee pays',
        employeePaysDisabledDescription: 'The workspace must pay conversion fees while the bank account uses a different currency.',
        errorMessage: "Currency conversion fee preference couldn't be changed. Please try again or contact support.",
    },
    workflowsCreateApprovalsPage: {
        title: 'Confirm',
        header: 'Add more approvers or confirm',
        additionalApprover: 'Additional approver',
        submitButton: 'Add workflow',
    },
    workflowsEditApprovalsPage: {
        chooseWorkflow: 'Choose workflow',
        chooseWorkflowDescription: ({approver, member}: {approver: string; member: string}) =>
            `${approver} is the first approver in more than one workflow. Choose the one ${member} should join.`,
        createNewWorkflow: 'Create new workflow',
        createNewWorkflowDescription: ({member, approver}: {member: string; approver: string}) => `Add a new workflow for ${member} with ${approver} as the first approver.`,
        memberNewWorkflowHeader: 'Add more approvers and confirm.',
        memberJoinWorkflowDescription: ({member}: {member: string}) => `${member} will join this workflow.`,
        memberNewWorkflowDescription: ({member}: {member: string}) => `${member} will move to this new workflow.`,
        memberChangeDescription: ({member}: {member: string}) => `Changing the first approver moves only ${member} to a different workflow.`,
        title: 'Edit approval workflow',
        deleteTitle: 'Delete approval workflow',
        deletePrompt: 'Are you sure you want to delete this approval workflow? All members will subsequently follow the default workflow.',
        hiddenRoutesTitle: 'Some reports will be routed differently',
        hiddenRoutesPrompt:
            'This workflow was set up with approvers who send some reports to other approvers, depending on the report total. Saving it keeps only the approvers shown here, so every report will go through them.',
    },
    workflowsExpensesFromPage: {
        title: 'Expenses from',
        header: 'When the following members submit expenses:',
        memberAlreadyInWorkflowTitle: 'Member already in a workflow',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName} is already in an approval workflow that submits to ${approverName}. Adding them here will move them to this workflow.`,
        moveEveryoneToThisWorkflowTitle: 'Move everyone to this workflow',
        moveEveryoneToThisWorkflowPrompt: 'You’re about to move everyone to this new approval workflow. Saving it will delete all other approval workflows. This action can’t be undone.',
    },
    workflowsApproverPage: {
        genericErrorMessage: "The approver couldn't be changed. Please try again or contact support.",
        title: 'Set approver',
        setFirstApprover: 'Set first approver',
        addApprover: 'Add approver',
        description: 'This person will approve the expenses.',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `When should ${approverName} approve?`,
        always: 'Always',
        overSetAmount: 'Only for reports over a set amount',
        reportTotal: 'Report total',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} only approves reports over ${amount}.`,
        removeApprover: 'Remove approver',
        next: 'Next',
        enterAmountError: 'Please enter a valid amount',
    },
    workflowsApprovalForkPage: {
        title: 'Approval fork',
        description: () => ({
            one: 'This workflow has inherited a fork in the approval workflow from Expensify Classic that differs from the configured workflow.',
            other: 'This workflow has inherited forks in the approval workflow from Expensify Classic that differ from the configured workflow.',
        }),
        forkNumber: ({number}: {number: number}) => `Fork ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> approves reports in this workflow.`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) => `<strong>${approver}</strong> approves reports over ${amount} in this workflow.`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> approves reports from <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> approves reports from <strong>${sender}</strong>.`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> final approves the reports ${range}.` : `<strong>${approver}</strong> final approves the reports.`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> final approves the reports from <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> final approves the reports from <strong>${sender}</strong>.`,
        underAmount: ({amount}: {amount: string}) => `under ${amount}`,
        overAmount: ({amount}: {amount: string}) => `over ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `between ${lowerAmount} and ${upperAmount}`,
        removeFork: 'Remove fork',
        removeForks: 'Remove forks',
    },
    workflowsPayerPage: {
        title: 'Authorized payer',
        genericErrorMessage: 'The authorized payer could not be changed. Please try again.',
        admins: 'Admins',
        payer: 'Payer',
        paymentAccount: 'Payment account',
        shareBankAccount: {
            shareTitle: 'Share bank account access?',
            shareDescription: ({admin}: {admin: string}) => `You'll need to share bank account access with ${admin} to make them the payer.`,
            validationTitle: 'Bank account awaiting validation',
            validationDescription: ({admin}: {admin: string}) =>
                `You need to <a href="#">validate this bank account</a>. Once that's done, you can share bank account access with ${admin} to make them the payer.`,
            errorTitle: "Can't change payer",
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} doesn't have access to this bank account, so you can't make them the payer. <a href="#">Chat with ${owner}</a> if the bank account should be shared.`,
        },
    },
    reportFraudPage: {
        title: 'Report virtual card fraud',
        description: 'If your virtual card details have been stolen or compromised, we’ll permanently deactivate your existing card and provide you with a new virtual card and number.',
        deactivateCard: 'Deactivate card',
        reportVirtualCardFraud: 'Report virtual card fraud',
    },
    reportFraudConfirmationPage: {
        title: 'Card fraud reported',
        description: 'We’ve permanently deactivated your existing card. When you go back to view your card details, you’ll have a new virtual card available.',
        descriptionCardNotReplaced: 'Your card was permanently deactivated. Please contact an admin to issue a new card.',
        buttonText: 'Got it, thanks!',
    },
    activateCardPage: {
        activateCard: 'Activate card',
        pleaseEnterLastFour: 'Please enter the last four digits of your card.',
        activatePhysicalCard: 'Activate physical card',
        fillInAllDetails: 'Please fill in all the details below',
        error: {
            thatDidNotMatch: "That didn't match the last 4 digits on your card. Please try again.",
        },
    },
    getPhysicalCard: {
        header: 'Get physical card',
        nameMessage: 'Enter your first and last name, as this will be shown on your card.',
        legalName: 'Legal name',
        legalFirstName: 'Legal first name',
        legalLastName: 'Legal last name',
        phoneMessage: 'Enter your phone number.',
        phoneNumber: 'Phone number',
        address: 'Address',
        addressMessage: 'Enter your shipping address.',
        streetAddress: 'Street Address',
        city: 'City',
        state: 'State',
        zipPostcode: 'Zip/Postcode',
        country: 'Country',
        confirmMessage: 'Please confirm your details below.',
        estimatedDeliveryMessage: 'Your physical card will arrive in 2-3 business days.',
        next: 'Next',
        getPhysicalCard: 'Get physical card',
        shipCard: 'Ship card',
    },
    transferAmountPage: {
        transfer: (amount: string) => `Transfer${amount ? ` ${amount}` : ''}`,
        instant: 'Instant (Debit card)',
        instantSummary: (rate: string, minAmount: string) => `${rate}% fee (${minAmount} minimum)`,
        ach: '1-3 Business days (Bank account)',
        achSummary: 'No fee',
        whichAccount: 'Which account?',
        fee: 'Fee',
        transferSuccess: 'Transfer successful!',
        transferDetailBankAccount: 'Your money should arrive in the next 1-3 business days.',
        transferDetailDebitCard: 'Your money should arrive immediately.',
        failedTransfer: 'Your balance isn’t fully settled. Please transfer to a bank account.',
        notHereSubTitle: 'Please transfer your balance from the wallet page',
        goToWallet: 'Go to Wallet',
    },
    chooseTransferAccountPage: {
        chooseAccount: 'Choose account',
    },
    paymentMethodList: {
        addPaymentMethod: 'Add payment method',
        addNewDebitCard: 'Add new debit card',
        addNewBankAccount: 'Add new bank account',
        accountLastFour: 'Ending in',
        cardLastFour: 'Card ending in',
        addFirstPaymentMethod: 'Add a payment method to send and receive payments directly in the app.',
        defaultPaymentMethod: 'Default',
    },
    agentsPage: {
        title: 'Agents',
        subtitle: `<muted-text>Agents handle your workflows for you, so you get hours back in your day. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Learn more</a>.</muted-text>`,
        findAgent: 'Find agent',
        deleteAgentsTitle: () => ({
            one: 'Delete agent',
            other: 'Delete agents',
        }),
        deleteAgentsMessage: () => ({
            one: 'Are you sure you want to delete this agent? This action cannot be undone.',
            other: 'Are you sure you want to delete these agents? This action cannot be undone.',
        }),
        newAgent: 'New agent',
        emptyAgents: {
            title: 'No agents created',
            subtitle: `<muted-text><centered-text>Stop manually doing stuff. Instruct an agent instead and save yourself lots of time. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Learn more</a>.</centered-text></muted-text>`,
        },
        error: {
            genericAdd: 'There was a problem adding this agent',
            genericUpdate: 'There was a problem updating this agent',
            updateName: "There was a problem updating this agent's name",
            updatePrompt: "There was a problem updating this agent's instructions",
            updateAvatar: "There was a problem updating this agent's avatar",
        },
    },
    connectionsPage: {
        title: 'Connections',
        gmail: {
            title: 'Gmail',
            description: 'Pull email receipts directly from your inbox.',
            active: 'Active',
            inactive: 'Inactive',
            notSyncedYet: 'Never synced',
            notSynced: 'Not synced',
            removeConnection: 'Remove connection',
            removeConnectionTitle: 'Remove Gmail connection',
            removeConnectionPrompt: (email: string) => `Are you sure you want to stop importing receipts for ${email}? This action cannot be undone.`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: "Couldn't connect to Gmail due to incorrect credentials.",
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: 'Your Google Workspace admin needs to approve Expensify.',
            },
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} updated this agent's instructions.\nPrevious instructions:\n${previousPrompt}\nNew instructions:\n${newPrompt}`,
    newAgentPage: {
        title: 'New agent',
        buildCustomAgent: 'Build custom agent',
        orStartWithTemplate: 'Or start with a template:',
        role: 'Agent',
        emptyTemplatesTitle: 'No templates yet',
        emptyTemplatesSubtitle: 'Build a custom agent to get started.',
    },
    addAgentPage: {
        title: 'Build custom agent',
        agentName: 'Agent name',
        instructions: 'Write custom instructions',
        createAgent: 'Create agent',
        editAvatar: 'Edit avatar',
        defaultAgentName: (displayName: string) => `${displayName}'s Agent`,
        defaultPrompt:
            'For every hotel stay, set the description to the city I visited.\n\nFor every rideshare trip, set the description to "Client travel."\n\nComment on any meal over $100 asking who attended.\n\nFlag any expense that\'s missing a receipt so I can add one before I submit.',
        copilotNote: 'This agent will be added as a full copilot of your account, so it can act on your behalf.',
    },
    editAgentPage: {
        title: 'Edit agent',
        agentName: 'Agent name',
        instructions: 'Write custom instructions',
        chatWithAgent: 'Chat with agent',
        viewAgentHistory: 'View agent history',
        copilotIntoAccount: 'Copilot into account',
        deleteAgent: 'Delete agent',
        deleteAgentTitle: 'Delete agent?',
        deleteAgentMessage: 'Are you sure you want to delete this agent? This action cannot be undone.',
    },
    editAgentAvatarPage: {
        title: 'Edit avatar',
    },
    editAgentNamePage: {
        title: 'Agent name',
    },
    editAgentPromptPage: {
        title: 'Write custom instructions',
        error: {
            emptyPrompt: 'Please enter instructions for your agent.',
        },
    },
    expenseRulesPage: {
        title: 'Expense rules',
        subtitle: 'These rules will apply to your expenses.',
        findRule: 'Find rule',
        emptyRules: {
            title: 'No rules yet',
            subtitle: 'Add a rule to automate expense reporting.',
        },
        changes: {
            billableUpdate: (value: boolean) => `Update expense ${value ? 'billable' : 'non-billable'}`,
            categoryUpdate: (value: string) => `Update category to "${value}"`,
            commentUpdate: (value: string) => `Update description to "${value}"`,
            merchantUpdate: (value: string) => `Update merchant to "${value}"`,
            reimbursableUpdate: (value: boolean) => `Update expense ${value ? 'reimbursable' : 'non-reimbursable'}`,
            tagUpdate: (value: string) => `Update tag to "${value}"`,
            taxUpdate: (value: string) => `Update tax rate to "${value}"`,
            billable: (value: boolean) => `expense ${value ? 'billable' : 'non-billable'}`,
            category: (value: string) => `category to "${value}"`,
            comment: (value: string) => `description to "${value}"`,
            merchant: (value: string) => `merchant to "${value}"`,
            reimbursable: (value: boolean) => `expense ${value ? 'reimbursable' : 'non-reimbursable'}`,
            tag: (value: string) => `tag to "${value}"`,
            tax: (value: string) => `tax rate to "${value}"`,
            report: (value: string) => `add to a report named "${value}"`,
        },
        newRule: 'New rule',
        createRuleFromExpensePrompt: ({merchant}: {merchant: string}) => `to automatically apply this change to your future ${merchant} expenses.`,
        addRule: {
            title: 'Add rule',
            expenseContains: 'If expense contains:',
            applyUpdates: 'Then apply these updates:',
            merchantHint: 'Type . to create a rule that applies to all merchants',
            addToReport: 'Add to a report named',
            createReport: 'Create report if necessary',
            applyToExistingExpenses: 'Apply to existing unsubmitted expenses',
            confirmError: 'Enter merchant and apply at least one update',
            confirmErrorMerchant: 'Please enter merchant',
            confirmErrorUpdate: 'Please apply at least one update',
            saveRule: 'Save rule',
        },
        editRule: {
            title: 'Edit rule',
        },
        deleteRule: {
            deleteSingle: 'Delete rule',
            deleteMultiple: 'Delete rules',
            deleteSinglePrompt: 'Are you sure you want to delete this rule?',
            deleteMultiplePrompt: 'Are you sure you want to delete these rules?',
        },
    },
    preferencesPage: {
        appSection: {
            title: 'App preferences',
        },
        distanceSection: {
            title: 'Distance preferences',
        },
        testSection: {
            title: 'Test preferences',
            subtitle: 'Settings to help debug and test the app on staging.',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: 'Receive relevant feature updates and Expensify news',
        muteAllSounds: 'Mute all sounds from Expensify',
    },
    priorityModePage: {
        priorityMode: 'Priority mode',
        explainerText: 'Choose whether to #focus on unread and pinned chats only, or show everything with the most recent and pinned chats at the top.',
        priorityModes: {
            default: {
                label: 'Most recent',
                description: 'Show all chats sorted by most recent',
            },
            gsd: {
                label: '#focus',
                description: 'Only show unread sorted alphabetically',
            },
        },
    },
    focusModeUpdateModal: {
        title: 'Welcome to #focus mode!',
        prompt: (priorityModePageUrl: string) =>
            `Stay on top of things by only seeing unread chats or chats that need your attention. Don’t worry, you can change this at any point in <a href="${priorityModePageUrl}">settings</a>.`,
    },
    inboxTabs: {
        all: 'All',
        todo: 'To-dos',
        unread: 'Unread',
        markAllAsRead: 'Mark all as read',
        markAllAsReadConfirmationPrompt: 'Are you sure you want to mark all chats as read?',
        markAllTodosAsReadConfirmationPrompt: 'Are you sure you want to mark all to-do chats as read?',
    },
    reportDetailsPage: {
        goToRoom: 'Go to room',
        inWorkspace: (policyName: string) => `in ${policyName}`,
        generatingPDF: 'Generate PDF',
        waitForPDF: 'Please wait while we generate the PDF.',
        errorPDF: 'There was an error when trying to generate your PDF',
        successPDF: "Your PDF has been generated! If it didn't automatically download, use the button below.",
    },
    reportDescriptionPage: {
        roomDescription: 'Room description',
        roomDescriptionOptional: 'Room description (optional)',
        explainerText: 'Set a custom description for the room.',
    },
    reportHistoryPage: {
        title: 'Report history',
        offlineMessage: "You're offline. Report history may be outdated.",
        created: 'created report',
        submitted: 'submitted',
        approved: 'approved',
        paid: 'paid',
        receivedPayment: 'received payment',
        markedAsManuallyExported: (label: string) => `marked this report as manually exported to ${label}`,
        toSubmit: 'to submit',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return 'to automatically submit';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `to automatically submit on the ${eta} of each month` : `to automatically submit ${eta}`;
        },
        toMarkAsDone: 'to mark as done',
        toApprove: 'to approve',
        toPay: 'to pay',
        minutesAgo: (count: number) => `${count}m ago`,
        hoursAgo: (count: number) => `${count}h ago`,
        daysAgo: () => ({
            one: '1d ago',
            other: (count: number) => `${count}d ago`,
        }),
    },
    groupChat: {
        lastMemberTitle: 'Heads up!',
        lastMemberWarning: "Since you're the last person here, leaving will make this chat inaccessible to all members. Are you sure you want to leave?",
        defaultReportName: (displayName: string) => `${displayName}'s group chat`,
    },
    languagePage: {
        language: 'Language',
        aiGenerated: 'The translations for this language are generated automatically and may contain errors.',
    },
    themePage: {
        theme: 'Theme',
        themes: {
            dark: {
                label: 'Dark',
            },
            light: {
                label: 'Light',
            },
            system: {
                label: 'Use device settings',
            },
        },
        highContrastMode: 'High contrast mode',
        enableHighContrast: 'Enable high contrast',
        disableHighContrast: 'Disable high contrast',
        chooseThemeBelowOrSync: 'Choose a theme below, or sync with your device settings.',
    },
    termsOfUse: {
        terms: `<muted-text-xs>By logging in, you agree to the <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Terms of Service</a> and <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacy</a>.</muted-text-xs>`,
        license: `Money transmission is provided by ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} (NMLS ID:2017010) pursuant to its <a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">licenses</a>.`,
    },
    validateCodeForm: {
        securityCodeNotReceived: "Didn't receive a security code?",
        avoidScamsMessage: '<strong>Avoid scams. Do not share your code with anyone.</strong> Our team will never call, text, or email you for this code.',
        enterAuthenticatorCode: 'Please enter your authenticator code',
        enterRecoveryCode: 'Please enter your recovery code',
        requiredWhen2FAEnabled: 'Required when 2FA is enabled',
        requestNewCode: ({timeRemaining}: {timeRemaining: string}) => `Request a new code in <a>${timeRemaining}</a>`,
        // @context Screen reader label for the countdown shown before a new magic code can be requested. Read instead of the visible "Request a new code in 00:26" text.
        requestNewCodeAccessibilityLabel: ({count}: {count: number}) => ({
            one: 'Request a new code in 1 second',
            other: `Request a new code in ${count} seconds`,
        }),
        requestNewCodeAfterErrorOccurred: 'Request a new code',
        timeRemainingAnnouncement: ({count}: {count: number}) => ({
            one: 'Time remaining: 1 second',
            other: `Time remaining: ${count} seconds`,
        }),
        timeExpiredAnnouncement: 'The time has expired',
        error: {
            pleaseFillSecurityCode: 'Please enter your security code',
            tooManyAttempts: 'Too many attempts. Please try again later.',
            incorrectSecurityCode: 'Incorrect or invalid security code. Please try again or request a new code.',
            pleaseFillTwoFactorAuth: 'Please enter your two-factor authentication code',
        },
    },
    passwordForm: {
        pleaseFillOutAllFields: 'Please fill out all fields',
        pleaseFillPassword: 'Please enter your password',
        pleaseFillTwoFactorAuth: 'Please enter your two-factor code',
        enterYourTwoFactorAuthenticationCodeToContinue: 'Enter your two-factor authentication code to continue',
        forgot: 'Forgot?',
        requiredWhen2FAEnabled: 'Required when 2FA is enabled',
        error: {
            incorrectPassword: 'Incorrect password. Please try again.',
            incorrectLoginOrPassword: 'Incorrect login or password. Please try again.',
            incorrect2fa: 'Incorrect two-factor authentication code. Please try again.',
            twoFactorAuthenticationEnabled: 'You have 2FA enabled on this account. Please sign in using your email or phone number.',
            invalidLoginOrPassword: 'Invalid login or password. Please try again or reset your password.',
            unableToResetPassword:
                'We were unable to change your password. This is likely due to an expired password reset link in an old password reset email. We have emailed you a new link so you can try again. Check your Inbox and your Spam folder; it should arrive in just a few minutes.',
            noAccess: 'You do not have access to this application. Please add your GitHub username for access.',
            accountLocked: 'Your account has been locked after too many unsuccessful attempts. Please try again after 1 hour.',
            fallback: 'Something went wrong. Please try again later.',
        },
    },
    loginForm: {
        phoneOrEmail: 'Phone or email',
        error: {
            invalidFormatEmailLogin: 'The email entered is invalid. Please fix the format and try again.',
            agentSignInBlocked: "Agent accounts can't be signed into directly. To use an agent, sign in with your own account and access it via Copilot.",
        },
        cannotGetAccountDetails: "Couldn't retrieve account details. Please wait a few minutes and try again.",
        loginForm: 'Login form',
        notYou: (user: string) => `Not ${user}?`,
    },
    onboarding: {
        welcome: 'Welcome!',
        welcomeSignOffTitleManageTeam: 'Once you finish the tasks above, we can explore more functionality like approval workflows and rules!',
        welcomeSignOffTitle: "It's great to meet you!",
        getStarted: 'Get started',
        whatsYourName: "What's your name?",
        peopleYouMayKnow: "See if your team's in Expensify",
        workspaceYouMayJoin: (domain: string, email: string) => `Enter the code sent to ${email} to check if anyone from ${domain} has a workspace you can join.`,
        joinAWorkspace: 'Join a workspace',
        listOfWorkspaces: "Here's the list of workspaces you can join.",
        skipForNow: 'Skip for now',
        workspaceMemberList: ({count, policyOwner}: {count: number; policyOwner: string}) => ({
            one: `1 member • ${policyOwner}`,
            other: `${count} members • ${policyOwner}`,
        }),
        whereYouWork: 'Where do you work?',
        errorSelection: 'Select an option to move forward',
        purpose: {
            title: 'What do you want to do today?',
            errorContinue: 'Please press continue to get set up',
            errorBackButton: 'Please finish the setup questions to start using the app',
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: 'Join my company workspace',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: 'Submit expenses to my employer',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: "Manage my team's expenses",
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: 'Track expenses for my business',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: 'Organize my personal spending',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: 'Something else',
        },
        personalTrackGoal: {
            title: 'What are you looking to track?',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: 'Costs for an investment property',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: 'Household expenses',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: 'Side project expenses',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: 'Something else',
            somethingElsePlaceholder: 'What are you tracking?',
        },
        employees: {
            title: 'How many employees do you have?',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1-4 employees',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5-9 employees',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10-50 employees',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51-100 employees',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: '101-1,000 employees',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: 'More than 1,000 employees',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5-10 employees',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1-10 employees',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11-50 employees',
        },
        accounting: {
            title: 'Do you use any accounting software?',
            otherAccountingSoftware: 'Name of software',
            soon: 'Soon',
            waitlistNotice: 'Continuing joins the waitlist. Concierge will message you when this integration is ready.',
            unsupportedTitle: (software: string) => `We don’t support “${software}” yet`,
            unsupportedSubtitle: 'Use the button below and we’ll look into supporting it in the future',
            confirmSoftware: (software: string) => `Yes, “${software}” is what I use`,
        },
        interestedFeatures: {
            title: 'Select the features you want',
            featuresAlreadyEnabled: 'Your workspace already has the following enabled:',
            featureYouMayBeInterestedIn: 'Enable additional features you may be interested in:',
        },
        error: {
            requiredFirstName: 'Please input your first name to continue',
        },
        workEmail: {
            title: 'What’s your work email?',
            subtitle: 'Expensify works best when you connect your work email.',
            explanationModal: {
                descriptionOne: 'Forward to receipts@expensify.com for scanning',
                descriptionTwo: 'Join your colleagues already using Expensify',
                descriptionThree: 'Enjoy a more customized experience',
            },
            addWorkEmail: 'Add work email',
        },
        workEmailValidation: {
            title: 'Verify your work email',
            securityCodeSent: (workEmail: string | undefined) => `Please enter the security code sent to ${workEmail}. It should arrive in a minute or two.`,
        },
        workEmailValidationError: {
            publicEmail: 'Please enter a valid work email from a private domain e.g. mitch@company.com',
            sameAsSignupEmail: 'Please enter a different email than the one you signed up with',
            offline: 'We couldn’t add your work email as you appear to be offline',
        },
        workEmail2FAError: 'This login is an existing account with Two-Factor Authentication (2FA) enabled.',
        singleSignOnError: 'This login is an existing account with SSO/SAML enabled.',
        mergeBlockScreen: {
            title: 'Couldn’t add work email',
            subtitle: (workEmail: string | undefined) => `We couldn’t add ${workEmail}. Please try again later in Settings or chat with Concierge for guidance.`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) => `Sign in with ${workEmail} and merge this account from Account > Security > Merge accounts.`,
            workAccountClosedSubtitle: 'The work account associated with this email is closed. Please contact your company admin to reactivate it, or sign up with a different email.',
            domainControlledSubtitle: (workEmail: string | undefined) => `${workEmail} is a domain controlled login for an existing Expensify account.`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `Take a [test drive](${testDriveURL})`,
                description: ({testDriveURL}) => `[Take a quick product tour](${testDriveURL}) to see why Expensify is the fastest way to do your expenses.`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `Take a [test drive](${testDriveURL})`,
                description: ({testDriveURL}) => `Take us for a [test drive](${testDriveURL}) and get your team *3 free months of Expensify!*`,
            },
            addExpenseApprovalsTask: {
                title: 'Add expense approvals',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *Add expense approvals* to review your team's spend and keep it under control.

                        Here's how:

                        1. Go to *Workspaces*.
                        2. Select your workspace.
                        3. Click *More features*.
                        4. Enable *Workflows*.
                        5. Navigate to *Workflows* in the workspace editor.
                        6. Enable *Approvals*.
                        7. You'll be set as the expense approver. You can change this to any admin once you invite your team.

                        [Take me to more features](${workspaceMoreFeaturesLink}).
                    `),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[Create](${workspaceConfirmationLink}) a workspace`,
                description: 'Create a workspace and configure the settings with the help of your account executive!',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `Create a [workspace](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *Create a workspace* to track expenses, scan receipts, chat, and more.

                        1. Click *Workspaces* > *New workspace*.

                        *Your new workspace is ready!* [Check it out](${workspaceSettingsLink}).
                    `),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `Set up [categories](${workspaceCategoriesLink})`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *Set up categories* so your team can code expenses for easy reporting.

                        1. Click *Workspaces*.
                        2. Select your workspace.
                        3. Click *Categories*.
                        4. Disable any categories you don't need.
                        5. Add your own categories in the top right.

                        [Take me to workspace category settings](${workspaceCategoriesLink}).

                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: 'Create an expense',
                description: Str.dedent(`
                    *Create an expense* by entering an amount or scanning a receipt.


                    1. Click the *+* button.
                    2. Choose *Create expense*.
                    3. Enter an amount or scan a receipt.
                    4. Add your boss's email or phone number.
                    5. Click *Create*.

                    And you're done!
                `),
            },
            adminSubmitExpenseTask: {
                title: 'Create an expense',
                description: Str.dedent(`
                    *Create an expense* by entering an amount or scanning a receipt.


                    1. Click the *+* button.
                    2. Choose *Create expense*.
                    3. Enter an amount or scan a receipt.
                    4. Confirm details.
                    5. Click *Create*.

                    And you're done!
                `),
            },
            trackExpenseTask: {
                title: 'Track an expense',
                description: Str.dedent(`
                    *Track an expense* in any currency, whether you have a receipt or not.

                    1. Click the *+* button.
                    2. Choose *Create expense*.
                    3. Enter an amount or scan a receipt.
                    4. Choose your *personal* space.
                    5. Click *Create*.

                    And you're done! Yep, it's that easy.
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `Connect${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : ' to'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'your' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        Connect ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'your' : 'to'} ${integrationName} for automatic expense coding and syncing that makes month-end close a breeze.

                        1. Click *Workspaces*.
                        2. Select your workspace.
                        3. Click *Connections*.
                        4. Find ${integrationName}.
                        5. Click *Connect*.

                        [Take me to accounting](${workspaceAccountingLink}).
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `Connect [your corporate cards](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        Connect the cards you already have for automatic transaction import, receipt matching, and reconciliation.

                        1. Click *Workspaces*.
                        2. Select your workspace.
                        3. Click *Company cards*.
                        4. Follow the prompts to connect your cards.

                        [Take me to company cards](${corporateCardLink}).
                    `),
            },

            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `Invite [your team](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Invite your team* to Expensify so they can start tracking expenses today.

                        1. Click *Workspaces*.
                        2. Select your workspace.
                        3. Click *Members* > *Invite member*.
                        4. Enter emails or phone numbers.
                        5. Add a custom invite message if you'd like!

                        [Take me to workspace members](${workspaceMembersLink}).

                    `),
            },

            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `Set up [categories](${workspaceCategoriesLink}) and [tags](${workspaceTagsLink})`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *Set up categories and tags* so your team can code expenses for easy reporting.

                        Import them automatically by [connecting your accounting software](${workspaceAccountingLink}), or set them up manually in your [workspace settings](${workspaceCategoriesLink}).
                    `),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `Set up [tags](${workspaceTagsLink})`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        Use tags to add extra expense details like projects, clients, locations, and departments. If you need multiple levels of tags, you can upgrade to the Control plan.

                        1. Click *Workspaces*.
                        2. Select your workspace.
                        3. Click *More features*.
                        4. Enable *Tags*.
                        5. Navigate to *Tags* in the workspace editor.
                        6. Click *+ Add tag* to make your own.

                        [Take me to more features](${workspaceMoreFeaturesLink}).

                    `),
            },

            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `Invite your [accountant](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Invite your accountant* to collaborate on your workspace and manage your business expenses.

                        1. Click *Workspaces*.
                        2. Select your workspace.
                        3. Click *Members*.
                        4. Click *Invite member*.
                        5. Enter your accountant's email address.

                        [Invite your accountant now](${workspaceMembersLink}).
                    `),
            },

            startChatTask: {
                title: 'Start a chat',
                description: Str.dedent(`
                    *Start a chat* with anyone using their email or phone number.

                    1. Click the *+* button.
                    2. Choose *Start chat*.
                    3. Enter an email or phone number.

                    If they're not using Expensify already, they'll be invited automatically.

                    Every chat will also turn into an email or text that they can respond to directly.
                `),
            },

            splitExpenseTask: {
                title: 'Split an expense',
                description: Str.dedent(`
                    *Split expenses* with one or more people.

                    1. Click the *+* button.
                    2. Choose *Start chat*.
                    3. Enter emails or phone numbers.
                    4. Click the grey *+* button in the chat > *Split expense*.
                    5. Create the expense by selecting *Manual*, *Scan*, or *Distance*.

                    Feel free to add more details if you want, or just send it off. Let's get you paid back!
                `),
            },

            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `Review your [workspace settings](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        Here's how to review and update your workspace settings:
                        1. Click Workspaces.
                        2. Select your workspace.
                        3. Review and update your settings.
                        [Go to your workspace.](${workspaceSettingsLink})
                    `),
            },
            createReportTask: {
                title: 'Create your first report',
                description: Str.dedent(`
                    Here's how to create a report:

                    1. Click the *+* button.
                    2. Choose *Create report*.
                    3. Click *Add expense*.
                    4. Add your first expense.

                    And you're done!
                `),
            },
            addWorkEmailTask: {
                title: 'Add your work email',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. Open [Add work email](${workEmailLink}).
                        2. Enter your company email address.
                        3. Enter the code we email you.
                        4. Pick a workspace to join, or click *Ask to join* to send a request to the workspace owner.
                    `),
            },
            validateEmailTask: {
                title: 'Validate your email',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. Open [Validate your account](${validateEmailLink}).
                        2. Enter the code we sent to ${workEmail}.
                        3. Pick a workspace to join, or click *Ask to join* to send a request to the workspace owner.
                    `),
            },
            joinWorkspaceTask: {
                title: "Join your company's workspace",
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. Open [Join a workspace](${joinWorkspaceLink}).
                        2. Find your team in the list. Each one shows its owner and how many people are on it, largest first. Click *Show more* if you don't see yours.
                        3. Click *Join now*, or *Ask to join* if it needs admin approval.
                    `),
            },
        } satisfies Record<string, Pick<OnboardingTask, 'title' | 'description'>>,
        testDrive: {
            name: ({testDriveURL}: {testDriveURL?: string}) => (testDriveURL ? `Take a [test drive](${testDriveURL})` : 'Take a test drive'),
            embeddedDemoIframeTitle: 'Test Drive',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: 'Getting paid back is as easy as sending a message. Let’s go over the basics.',
            onboardingPersonalSpendMessage: 'Here’s how to track your spend in a few clicks.',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # Your free trial has started! Let's get you set up.
                        👋 Hey there, I'm your Expensify account executive. I've already created a workspace to help manage your team's receipts and expenses. To make the most of your 30-day free trial, just follow the remaining setup steps below!
                    `)
                    : Str.dedent(`
                        # Your free trial has started! Let's get you set up.
                        👋 Hey there, I'm your Expensify account executive. Now that you've created a workspace, make the most of your 30-day free trial by following the steps below!
                    `),
            onboardingTrackWorkspaceMessage: 'To make the most of your 30-day free trial, follow the remaining steps below:',
            onboardingChatSplitMessage: 'Splitting bills with friends is as easy as sending a message. Here’s how.',
            onboardingAdminMessage: "Learn how to manage your team's workspace as an admin and submit your own expenses.",
            onboardingTestDriveReceiverMessage: "*You've got 3 months free! Get started below.*",
            onboardingJoinWorkspaceAddWorkEmailMessage:
                "Since you're looking to join your company's workspace, I haven't created one for you. Add your work email and I'll check which workspaces at your company you can join.",
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `Since you're looking to join your company's workspace, I haven't created one for you. Verify your email, and I'll check which workspaces at ${companyDomain} you can join.`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `Since you're looking to join your company's workspace, I haven't created one for you. Your team at ${companyDomain} is already on Expensify. [Take a look at the workspaces you can join.](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage: "It doesn't look like your company has any joinable workspaces. Please reach out to your admin and have them invite you to their workspace.",
        },
        workspace: {
            title: 'Stay organized with a workspace',
            subtitle: 'Unlock powerful tools to simplify your expense management, all in one place. With a workspace, you can:',
            explanationModal: {
                descriptionOne: 'Track and organize receipts',
                descriptionTwo: 'Categorize and tag expenses',
                descriptionThree: 'Create and share reports',
            },
            price: (price?: string) => `Try it free for 30 days, then upgrade for just <strong>${price ?? '$5'}/user/month</strong>.`,
            createWorkspace: 'Create workspace',
        },
        confirmWorkspace: {
            title: 'Confirm workspace',
            subtitle: 'Create a workspace to track receipts, reimburse expenses, manage travel, create reports, and more — all at the speed of chat.',
        },
        inviteMembers: {
            title: 'Invite members',
            subtitle: 'Add your team or invite your accountant. The more, the merrier!',
        },
    },
    featureTraining: {
        doNotShowAgain: "Don't show me this again",
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: 'Name cannot contain special characters',
            containsReservedWord: 'Name cannot contain the words Expensify or Concierge',
            hasInvalidCharacter: 'Name cannot contain a comma or semicolon',
            requiredFirstName: 'First name cannot be empty',
        },
    },
    privatePersonalDetails: {
        enterLegalName: "What's your legal name?",
        enterDateOfBirth: "What's your date of birth?",
        enterAddress: "What's your address?",
        enterPhoneNumber: "What's your phone number?",
        personalDetails: 'Personal details',
        privateDataMessage: 'These details are used for travel and payments. They are never shown on your public profile.',
        basicDetails: 'Basic details',
        legalName: 'Legal name',
        legalFirstName: 'Legal first name',
        legalLastName: 'Legal last name',
        address: 'Home address',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} uses this address for commuter exclusions.`,
        error: {
            dateShouldBeBefore: (dateString: string) => `Date should be before ${dateString}`,
            dateShouldBeAfter: (dateString: string) => `Date should be after ${dateString}`,
            cannotIncludeCommaOrSemicolon: 'Name cannot contain a comma or semicolon',
            incorrectZipFormat: (zipFormat?: string) => `Incorrect zip code format${zipFormat ? ` Acceptable format: ${zipFormat}` : ''}`,
            invalidPhoneNumber: `Please ensure the phone number is valid (e.g. ${CONST.EXAMPLE_PHONE_NUMBER})`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: 'Link has been re-sent',
        weSentYouSecuritySignInLink: (login: string, loginType: string) => `I've sent a security sign-in link to ${login}. Please check your ${loginType} to sign in.`,
        resendLink: 'Resend link',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) => `To validate ${secondaryLogin}, please resend the security code from the Account Settings of ${primaryLogin}.`,
        noLongerHaveAccess: (primaryLogin: string) => `If you no longer have access to ${primaryLogin}, please unlink your accounts.`,
        unlink: 'Unlink',
        linkSent: 'Link sent!',
        successfullyUnlinkedLogin: 'Secondary login successfully unlinked!',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login: string) => `Our email provider has temporarily suspended emails to ${login} due to delivery issues. To unblock your login, please follow these steps:`,
        confirmThat: (login: string) =>
            `<strong>Confirm that ${login} is spelled correctly and is a real, deliverable email address.</strong> Email aliases such as "expenses@domain.com" must have access to their own email inbox for it to be a valid Expensify login.`,
        ensureYourEmailClient: `<strong>Ensure your email client allows expensify.com emails.</strong> You can find directions on how to complete this step <a href="${CONST.SET_NOTIFICATION_LINK}">here</a> but you may need your IT department to help configure your email settings.`,
        onceTheAbove: `Once the above steps are completed, please reach out to <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a> to unblock your login.`,
    },
    emailIssuePage: {
        title: 'Email issue',
        intro: (login: string) => `Our email provider paused sending to <strong>${login}</strong> due to delivery issues. To fix this issue:`,
        confirmEmailTitle: 'Confirm your email address',
        confirmEmailDescription: (login: string) =>
            `Make sure <strong>${login}</strong> is spelled correctly and is a real inbox. Aliases like "expenses@domain.com" need their own working inbox to log into Expensify.`,
        allowlistTitle: 'Allowlist expensify.com',
        allowlistDescription: `Add <strong>expensify.com</strong> to your email client's allowlist. You may need IT to adjust server settings via <a href="${CONST.SET_NOTIFICATION_LINK}">these directions</a>.`,
        getHelpFromConcierge: 'Get help from Concierge',
        completedSteps: "I've completed the above steps",
        errorTitle: 'Something went wrong. Please try again',
        errorPrompt: "Looks like something didn't work. Please try again. If the issue persists, please reach out to Concierge.",
    },
    openAppFailureModal: {
        title: 'Something went wrong...',
        subtitle: `We have not been able to load all of your data. We have been notified and are looking into the problem. If this persists, please reach out to`,
        refreshAndTryAgain: 'Refresh and try again',
    },
    cloudflareChallengeModal: {
        title: 'Security check',
        body: 'Please complete the check to continue',
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login: string) => `We've been unable to deliver SMS messages to ${login}, so we've suspended it temporarily. Please try validating your number:`,
        validationSuccess: 'Your number has been validated! Click below to send a new security sign-in code.',
        validationFailed: ({timeText}: {timeText: string}) =>
            timeText ? `Hold tight! You need to wait ${timeText} before trying to validate your number again.` : 'Please wait a moment before trying again.',
    },
    welcomeSignUpForm: {
        join: 'Join',
        smsConsentIntro: 'By providing my phone number:',
        transactionalSMSConsent: 'I agree to receive transactional account alerts from Expensify.',
        marketingSMSConsent: 'I agree to receive marketing texts from Expensify.',
        termsWithSMSRates: `<muted-text-xs>By logging in, you agree to the <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Terms of Service</a> and <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacy</a>. Standard message and data rates may apply. Message frequency varies. Reply HELP for help. Reply STOP to opt out.</muted-text-xs>`,
    },
    detailsPage: {
        localTime: 'Local time',
    },
    newChatPage: {
        startGroup: 'Start group',
        addToGroup: 'Add to group',
        addUserToGroup: (username: string) => `Add ${username} to group`,
    },
    yearPickerPage: {
        year: 'Year',
        selectYear: 'Please select a year',
    },
    monthPickerPage: {
        month: 'Month',
        selectMonth: 'Please select a month',
    },
    notFound: {
        chatYouLookingForCannotBeFound: 'The chat you are looking for cannot be found.',
        getMeOutOfHere: 'Get me out of here',
        iouReportNotFound: 'The payment details you are looking for cannot be found.',
        notHere: "Hmm... it's not here",
        pageNotFound: 'Oops, this page cannot be found',
        noAccess: 'This chat or expense may have been deleted or you do not have access to it.\n\nFor any questions please contact concierge@expensify.com',
        goBackHome: 'Go back to home page',
        commentYouLookingForCannotBeFound: 'The comment you are looking for cannot be found.',
        goToChatInstead: 'Go to the chat instead.',
        contactConcierge: 'For any questions please contact concierge@expensify.com',
    },
    errorPage: {
        title: ({isBreakLine}: {isBreakLine: boolean}) => `Oops... ${isBreakLine ? '\n' : ''}Something went wrong`,
        subtitle: 'Your request could not be completed. Please try again later.',
        wrongTypeSubtitle: "That search isn't valid. Try adjusting your search criteria.",
    },
    statusPage: {
        status: 'Status',
        statusExplanation: 'Set your status with an emoji and optional message.',
        today: 'Today',
        clearStatus: 'Clear status',
        save: 'Save',
        message: 'Message',
        timePeriods: {
            never: 'Never',
            thirtyMinutes: '30 minutes',
            oneHour: '1 hour',
            afterToday: 'Today',
            afterWeek: 'A week',
            custom: 'Custom',
        },
        untilTomorrow: 'Until tomorrow',
        untilTime: (time: string) => `Until ${time}`,
        date: 'Date',
        time: 'Time',
        clearAfter: 'Clear after',
        whenClearStatus: 'When should we clear your status?',
        setVacationDelegate: `Set a vacation delegate to approve reports on your behalf while you're out of office.`,
        cannotSetVacationDelegate: `You can't set a vacation delegate because you're currently the delegate for the following members:`,
        addVacationDelegate: 'Add vacation delegate',
        vacationDelegateError: 'There was an error updating your vacation delegate.',
        asVacationDelegate: (nameOrEmail: string) => `as ${nameOrEmail}'s vacation delegate`,
        toAsVacationDelegate: (submittedToName: string, vacationDelegateName: string) => `to ${submittedToName} as vacation delegate for ${vacationDelegateName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate: string) =>
                `<strong>${delegate}</strong> is not a member of the workspaces below. Admins of the workspaces you don't manage will be asked to add them.`,
            notAMemberInviteThemNow: (delegate: string) => `<strong>${delegate}</strong> is not a member of the workspaces below. Do you want to invite them now?`,
            notAMemberMixed: (delegate: string) =>
                `<strong>${delegate}</strong> isn't a member of the workspaces below. Admins of the workspaces you don't manage will be asked to add them. Do you want to invite them to the ones you are an admin of now?`,
            youAreAMemberOf: 'You are a member of these workspaces:',
            youAreAnAdminOf: 'You are an admin of these workspaces:',
            chooseDelegate: 'Choose delegate',
            clearAfterRecommended: 'Clear after (recommended)',
            willClearOn: (date: string) => `Vacation delegate will clear on ${date}`,
            until: (date: string) => `Until ${date}`,
            removeDelegate: 'Remove vacation delegate',
            unsupportedTimezone: "A clear date can't be set because the profile timezone isn't recognized. Update the timezone in Profile and try again.",
            unsupportedMemberTimezone:
                "A clear date can't be set because this member's profile timezone isn't recognized. Ask them to update the timezone in their Profile, or remove the clear date.",
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}, completed`,
    stepCounter: (step: number, total?: number, text?: string) => {
        let result = `Step ${step}`;

        if (total) {
            result = `${result} of ${total}`;
        }

        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: 'Bank info',
        confirmBankInfo: 'Confirm bank info',
        manuallyAdd: 'Manually add your bank account',
        letsDoubleCheck: "Let's double check that everything looks right.",
        accountEnding: 'Account ending in',
        thisBankAccount: 'This bank account will be used for business payments on your workspace',
        accountNumber: 'Account number',
        routingNumber: 'Routing number',
        bsbNumber: 'BSB',
        chooseAnAccountBelow: 'Choose an account below',
        addBankAccount: 'Add bank account',
        chooseAnAccount: 'Choose an account',
        connectOnlineWithPlaid: 'Log into your bank',
        connectManually: 'Connect manually',
        desktopConnection: 'Note: To connect with Chase, Wells Fargo, Capital One or Bank of America, please click here to complete this process in a browser.',
        yourDataIsSecure: 'Your data is secure',
        toGetStarted: 'Add a bank account to reimburse expenses, issue Expensify Cards, collect invoice payments, and pay bills all from one place.',
        plaidBodyCopy: 'Give your employees an easier way to pay - and get paid back - for company expenses.',
        checkHelpLine: 'Your routing number and account number can be found on a check for the account.',
        bankAccountPurposeTitle: 'What do you want to do with your bank account?',
        getReimbursed: 'Get reimbursed',
        getReimbursedDescription: 'By employer or others',
        makePayments: 'Make business payments',
        makePaymentsDescription: 'Pay expenses or issue Expensify Cards',
        hasPhoneLoginError: (contactMethodRoute: string) =>
            `To connect a bank account, please <a href="${contactMethodRoute}">add an email as your primary login</a> and try again. You can add your phone number as a secondary login.`,
        hasBeenThrottledError: 'An error occurred while adding your bank account. Please wait a few minutes and try again.',
        hasCurrencyError: (workspaceRoute: string) =>
            `Oops! It appears that your workspace currency is set to a different currency than USD. To proceed, please go to <a href="${workspaceRoute}">your workspace settings</a> to set it to USD and try again.`,
        bbaAdded: 'Business bank account added!',
        bbaAddedDescription: "It's ready to be used for payments.",
        lockedBankAccount: 'Locked bank account',
        unlockBankAccount: 'Unlock bank account',
        youCantPayThis: `You can't pay this report because you have a <a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">locked bank account</a>. Tap below and Concierge will help with the next steps to unlock it.`,
        unlockAlreadyRequestedTitle: 'Request already submitted',
        unlockAlreadyRequestedDescription: 'Your request to unlock this bank account has already been sent. Concierge will reach out if anything else is needed.',
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Expensify Business Bank Account ${maskedAccountNumber}</h1><p>Thank you for submitting a request to unlock your bank account. Withdrawal requests can be rejected due to insufficient funds, or if the bank account has not been enabled for direct debit. We will review your case and reach out to you if we need anything else to resolve this issue.</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Expensify Business Bank Account ${maskedAccountNumber}\nThank you for submitting a request to unlock your bank account. Withdrawal requests can be rejected due to insufficient funds, or if the bank account has not been enabled for direct debit. We will review your case and reach out to you if we need anything else to resolve this issue.`,
        error: {
            youNeedToSelectAnOption: 'Please select an option to proceed',
            noBankAccountAvailable: "Sorry, there's no bank account available",
            noBankAccountSelected: 'Please choose an account',
            taxID: 'Please enter a valid tax ID number',
            website: 'Please enter a valid website',
            zipCode: `Please enter a valid ZIP code using the format: ${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}`,
            phoneNumber: 'Please enter a valid phone number',
            email: 'Please enter a valid email address',
            companyName: 'Please enter a valid business name',
            addressCity: 'Please enter a valid city',
            addressStreet: 'Please enter a valid street address',
            physicalAddressRequired: 'A physical address is required. PO boxes and mail drops are not accepted.',
            addressState: 'Please select a valid state',
            incorporationDateFuture: "Incorporation date can't be in the future",
            incorporationState: 'Please select a valid state',
            industryCode: 'Please enter a valid industry classification code with six digits',
            restrictedBusiness: "Please confirm the business isn't on the list of restricted businesses",
            routingNumber: 'Please enter a valid routing number',
            accountNumber: 'Please enter a valid account number',
            bsbNumber: 'Please enter a valid BSB, like 123-456',
            routingAndAccountNumberCannotBeSame: "Routing and account numbers can't match",
            companyType: 'Please select a valid company type',
            tooManyAttempts: 'Due to a high number of login attempts, this option has been disabled for 24 hours. Please try again later or enter details manually instead.',
            address: 'Please enter a valid address',
            dob: 'Please select a valid date of birth',
            age: 'Must be over 18 years old',
            ssnLast4: 'Please enter valid last 4 digits of SSN',
            firstName: 'Please enter a valid first name',
            lastName: 'Please enter a valid last name',
            noDefaultDepositAccountOrDebitCardAvailable: 'Please add a default deposit account or debit card',
            validationAmounts: 'The validation amounts you entered are incorrect. Please double check your bank statement and try again.',
            ownershipPercentage: 'Please enter a valid percentage number',
            deletePaymentBankAccount:
                "This bank account can't be deleted because it is used for Expensify Card payments. If you would still like to delete this account, please reach out to Concierge.",
            sameDepositAndWithdrawalAccount: 'The deposit and withdrawal accounts are the same.',
        },
    },
    listField: {
        editItem: ({name}: {name: string}) => `Edit ${name}`,
        removeItem: ({name}: {name: string}) => `Remove ${name}`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `Example: ${example}`,
        onFile: 'On file',
        fileCount: ({count}: {count: number}) => ({
            one: '1 file',
            other: `${count} files`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `Must be at least ${minLength} characters`,
            invalidFormat: ({example}: {example?: string}) => (example ? `Invalid format. Example: ${example}` : 'Invalid format'),
            invalidOption: 'Choose one of the available options',
            outOfRange: ({min, max}: {min: number; max: number}) => `Enter a value between ${min} and ${max}`,
            tooFewItems: ({min}: {min: number}) => `Add at least ${min}`,
            tooManyItems: ({max}: {max: number}) => `Add at most ${max}`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}, ${field}: ${error}`,
        },
        uploadFile: 'Upload file',
        selectDocumentToUpload: 'Select document to upload',
        addItem: ({item}: {item: string}) => `Add ${item}`,
        removeItemTitle: ({item}: {item: string}) => `Remove ${item}?`,
        removeItemPrompt: ({name}: {name: string}) => `Are you sure you want to remove ${name}?`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `${label} ending in ${ending}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item} ${number}`,
        questionsChanged: 'The questions on this page changed',
        continueOffline: {
            title: "You can't continue offline",
            prompt: "An internet connection is needed to fill out this form. Don't worry, we'll save your progress and you can continue when you're back online.",
            promptWithSensitiveAnswers:
                "An internet connection is needed to fill out this form. We'll save your progress so you can continue when you're back online. For your security, sensitive details aren't saved and will need to be entered again.",
            saveForLater: 'Save and fill out later',
            progressSaved: 'Your progress has been saved',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'SWIFT/BIC must be 8 or 11 characters long, with 6 letters followed by 2 or 5 letters or numbers.',
        countrySelectionStepHeader: "Where's your bank account located?",
        accountDetailsStepHeader: 'What are your account details?',
        accountTypeStepHeader: 'What type of account is this?',
        bankInformationStepHeader: 'What are your bank details?',
        accountHolderInformationStepHeader: 'What are the account holder details?',
        bankDetails: 'Bank details',
        accountHolderDetails: 'Account holder details',
        howDoWeProtectYourData: 'How do we protect your data?',
        notices: {
            katakanaName: 'Enter your name exactly as it appears on your Japanese bank account. It is usually written in カタカナ (katakana). A mismatch may delay or reject your payment.',
            alipayRecipients: 'Only mainland Chinese, Hong Kong, or Macao recipients can be paid through Alipay.',
            alipayLimits:
                'Alipay can receive up to 50,000 CNY per payment and between 300,000 and 600,000 CNY per year. Monthly limits on the number of payments may also apply, depending on the purpose of the payment.',
            malaysianNonResidentLimit:
                'Non-residents with a bank account in Malaysia can only receive 10,000 Malaysian ringgit per day. A payment above this limit may lead your bank to close your account.',
        },
        currencyHeader: "What's your bank account's currency?",
        confirmationStepHeader: 'Check your info.',
        confirmationStepSubHeader: 'Double check the details below, and check the terms box to confirm.',
        nameCheckMismatch: (nameOnAccount: string) => `This doesn't match the name on the account: ${nameOnAccount}. Fix it, or confirm again to use these details anyway.`,
        nameCheckUnmatched: "We couldn't match this to the account. Check it, or confirm again to use these details anyway.",
        toGetStarted: 'Add a personal bank account to receive reimbursements, pay invoices, or enable the Expensify Wallet.',
        updatePersonalInfo: 'Update bank account',
        updatePersonalInfoFailure: 'Unable to update bank account information. Please try again later.',
        updateSuccessTitle: 'Bank account updated!',
        updateSuccessHeader: 'Bank account updated',
        updateSuccessMessage: 'Congrats, your bank account is set up and ready to receive reimbursements.',
    },
    addPersonalBankAccountPage: {
        enterPassword: 'Enter Expensify password',
        alreadyAdded: 'This account has already been added.',
        chooseAccountLabel: 'Account',
        successTitle: 'Personal bank account added!',
        successMessage: 'Congrats, your bank account is set up and ready to receive reimbursements.',
        bankAccountAddedTitle: 'Bank account added!',
        bankAccountAddedMessage: 'Congrats, your personal bank account is set up and ready to receive reimbursements.',
    },
    attachmentView: {
        unknownFilename: 'Unknown filename',
        passwordRequired: 'Please enter a password',
        passwordIncorrect: 'Incorrect password. Please try again.',
        failedToLoadPDF: 'Failed to load PDF file',
        pdfPasswordForm: {
            title: 'Password protected PDF',
            infoText: 'This PDF is password protected.',
            beforeLinkText: 'Please',
            linkText: 'enter the password',
            afterLinkText: 'to view it.',
            formLabel: 'View PDF',
        },
        attachmentNotFound: 'Attachment not found',
        loadTimedOut: 'This image is taking too long to load.',
        retry: 'Retry',
    },
    messages: {
        errorMessageInvalidPhone: `Please enter a valid phone number without brackets or dashes. If you're outside the US, please include your country code (e.g. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
        errorMessageInvalidEmail: 'Invalid email',
        userIsAlreadyMember: (login: string, name: string) => `${login} is already a member of ${name}`,
        userIsAlreadyAnAdmin: (login: string, name: string) => `${login} is already an admin of ${name}`,
    },
    onfidoStep: {
        acceptTerms: 'By continuing with the request to activate your Expensify Wallet, you confirm that you have read, understand, and accept',
        facialScan: 'Onfido’s Facial Scan Policy and Release',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Onfido’s Facial Scan Policy and Release</a>, <a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>Privacy</a> and <a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>Terms of Service</a>.</muted-text-micro>`,
        verifyIdentity: 'Verify identity',
        letsVerifyIdentity: "Let's verify your identity",
        butFirst: `But first, the boring stuff. Read up on the legalese in the next step and click "Accept" when you're ready.`,
        genericError: 'An error occurred while processing this step. Please try again.',
        cameraPermissionsNotGranted: 'Enable camera access',
        cameraRequestMessage: 'We need access to your camera to complete bank account verification. Please enable via Settings > New Expensify.',
        microphonePermissionsNotGranted: 'Enable microphone access',
        microphoneRequestMessage: 'We need access to your microphone to complete bank account verification. Please enable via Settings > New Expensify.',
        originalDocumentNeeded: 'Please upload an original image of your ID rather than a screenshot or scanned image.',
        documentNeedsBetterQuality: 'Your ID appears to be damaged or has missing security features. Please upload an original image of an undamaged ID that is entirely visible.',
        imageNeedsBetterQuality: "There's an issue with the image quality of your ID. Please upload a new image where your entire ID can be seen clearly.",
        selfieIssue: "There's an issue with your selfie/video. Please upload a live selfie/video.",
        selfieNotMatching: "Your selfie/video doesn't match your ID. Please upload a new selfie/video where your face can be clearly seen.",
        selfieNotLive: "Your selfie/video doesn't appear to be a live photo/video. Please upload a live selfie/video.",
    },
    additionalDetailsStep: {
        headerTitle: 'Additional details',
        helpText: 'We need to confirm the following information before you can send and receive money from your wallet.',
        helpTextIdologyQuestions: 'We need to ask you just a few more questions to finish validating your identity.',
        helpLink: 'Learn more about why we need this.',
        legalFirstNameLabel: 'Legal first name',
        legalMiddleNameLabel: 'Legal middle name',
        legalLastNameLabel: 'Legal last name',
        selectAnswer: 'Please select a response to proceed',
        ssnFull9Error: 'Please enter a valid nine-digit SSN',
        needSSNFull9: "We're having trouble verifying your SSN. Please enter the full nine digits of your SSN.",
        weCouldNotVerify: "We couldn't verify",
        pleaseFixIt: 'Please fix this information before continuing',
        failedKYCMessage: ({conciergeEmail}: {conciergeEmail: string}) =>
            `We weren't able to verify your identity. Please try again later or reach out to <a href="mailto:${conciergeEmail}">${conciergeEmail}</a> if you have any questions.`,
    },
    termsStep: {
        headerTitle: 'Terms and fees',
        headerTitleRefactor: 'Fees and terms',
        haveReadAndAgreePlain: 'I have read and agree to receive electronic disclosures.',
        haveReadAndAgree: `I have read and agree to receive <a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">electronic disclosures</a>.`,
        agreeToThePlain: 'I agree to the Privacy and Wallet agreement.',
        agreeToThe: (walletAgreementUrl: string) => `I agree to the <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacy</a> and <a href="${walletAgreementUrl}">Wallet agreement</a>.`,
        enablePayments: 'Enable payments',
        monthlyFee: 'Monthly fee',
        inactivity: 'Inactivity',
        noOverdraftOrCredit: 'No overdraft/credit feature.',
        electronicFundsWithdrawal: 'Electronic funds withdrawal',
        standard: 'Standard',
        reviewTheFees: 'Take a look at some fees.',
        checkTheBoxes: 'Please check the boxes below.',
        agreeToTerms: 'Agree to the terms and you’ll be good to go!',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram: string) => `The Expensify Wallet is issued by ${walletProgram}.`,
            perPurchase: 'Per purchase',
            atmWithdrawal: 'ATM withdrawal',
            cashReload: 'Cash reload',
            inNetwork: 'in-network',
            outOfNetwork: 'out-of-network',
            atmBalanceInquiry: 'ATM balance inquiry (in-network or out-of-network)',
            customerService: 'Customer service (automated or live agent)',
            inactivityAfterTwelveMonths: 'Inactivity (after 12 months with no transactions)',
            weChargeOneFee: 'We charge 1 other type of fee. It is:',
            fdicInsurance: 'Your funds are eligible for FDIC insurance.',
            generalInfo: `For general information about prepaid accounts, visit <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>.`,
            conditionsDetails: `For details and conditions for all fees and services, visit <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> or calling +1 833-400-0904.`,
            electronicFundsWithdrawalInstant: 'Electronic funds withdrawal (instant)',
            electronicFundsInstantFeeMin: (amount: string) => `(min ${amount})`,
        },
        longTermsForm: {
            listOfAllFees: 'A list of all Expensify Wallet fees',
            typeOfFeeHeader: 'All fees',
            feeAmountHeader: 'Amount',
            moreDetailsHeader: 'Details',
            openingAccountTitle: 'Opening an account',
            openingAccountDetails: "There's no fee to open an account.",
            monthlyFeeDetails: "There's no monthly fee.",
            customerServiceTitle: 'Customer service',
            customerServiceDetails: 'There are no customer service fees.',
            inactivityDetails: "There's no inactivity fee.",
            sendingFundsTitle: 'Sending funds to another account holder',
            sendingFundsDetails: "There's no fee to send funds to another account holder using your balance, bank account, or debit card.",
            electronicFundsStandardDetails:
                "There's no fee to transfer funds from your Expensify Wallet to your bank account using the standard option. This transfer usually completes within 1-3 business days.",
            electronicFundsInstantDetails: (percentage: string, amount: string) =>
                "There's a fee to transfer funds from your Expensify Wallet to your linked debit card using the instant transfer option. This transfer usually completes within several minutes." +
                ` The fee is ${percentage}% of the transfer amount (with a minimum fee of ${amount}).`,
            fdicInsuranceBancorp: (amount: string) =>
                `Your funds are eligible for FDIC insurance. Your funds will be held at or transferred to ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, an FDIC-insured institution.` +
                ` Once there, your funds are insured up to ${amount} by the FDIC in the event ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK} fails, if specific deposit insurance requirements are met and your card is registered. See ${CONST.TERMS.FDIC_PREPAID} for details.`,
            contactExpensifyPayments: `Contact ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} by calling +1 833-400-0904, by email at ${CONST.EMAIL.CONCIERGE} or sign in at ${CONST.NEW_EXPENSIFY_URL}.`,
            generalInformation: `For general information about prepaid accounts, visit ${CONST.TERMS.CFPB_PREPAID}. If you have a complaint about a prepaid account, call the Consumer Financial Protection Bureau at 1-855-411-2372 or visit ${CONST.TERMS.CFPB_COMPLAINT}.`,
            printerFriendlyView: 'View printer-friendly version',
            automated: 'Automated',
            liveAgent: 'Live agent',
            instant: 'Instant',
            electronicFundsInstantFeeMin: (amount: string) => `Min ${amount}`,
        },
    },
    activateStep: {
        headerTitle: 'Enable payments',
        activatedTitle: 'Wallet activated!',
        activatedMessage: 'Congrats, your wallet is set up and ready to make payments.',
        checkBackLaterTitle: 'Just a minute...',
        checkBackLaterMessage: "We're still reviewing your information. Please check back later.",
        continueToPayment: 'Continue to payment',
        continueToTransfer: 'Continue to transfer',
    },
    companyStep: {
        headerTitle: 'Company information',
        subtitle: 'Almost done! For security purposes, we need to confirm some information:',
        legalBusinessName: 'Legal business name',
        companyWebsite: 'Company website',
        taxIDNumber: 'Tax ID number',
        taxIDNumberPlaceholder: '9 digits',
        companyType: 'Company type',
        incorporationDate: 'Incorporation date',
        incorporationState: 'Incorporation state',
        industryClassificationCode: 'Industry classification code',
        confirmCompanyIsNot: 'I confirm that this company is not on the',
        listOfRestrictedBusinesses: 'list of restricted businesses',
        incorporationDatePlaceholder: 'Start date (yyyy-mm-dd)',
        incorporationTypes: {
            LLC: 'LLC',
            CORPORATION: 'Corp',
            PARTNERSHIP: 'Partnership',
            COOPERATIVE: 'Cooperative',
            SOLE_PROPRIETORSHIP: 'Sole proprietorship',
            OTHER: 'Other',
        },
        industryClassification: 'Which industry is the business classified under?',
        industryClassificationCodePlaceholder: 'Search for industry classification code',
    },
    requestorStep: {
        headerTitle: 'Personal information',
        learnMore: 'Learn more',
        isMyDataSafe: 'Is my data safe?',
    },
    personalInfoStep: {
        personalInfo: 'Personal info',
        enterYourLegalFirstAndLast: "What's your legal name?",
        legalFirstName: 'Legal first name',
        legalLastName: 'Legal last name',
        legalName: 'Legal name',
        legalNameSubtitle: 'Please enter your full legal name as it appears on your ID.',
        enterYourDateOfBirth: "What's your date of birth?",
        enterTheLast4: 'What are the last four digits of your Social Security Number?',
        dontWorry: "Don't worry, we don't do any personal credit checks!",
        last4SSN: 'Last 4 of SSN',
        enterYourAddress: "What's your address?",
        address: 'Address',
        addressSubtitle: 'A physical address is required. PO boxes and mail drops are not accepted.',
        letsDoubleCheck: "Let's double check that everything looks right.",
        byAddingThisBankAccount: "By adding this bank account, you confirm that you've read, understand, and accept",
        whatsYourLegalName: 'What’s your legal name?',
        whatsYourDOB: 'What’s your date of birth?',
        whatsYourAddress: 'What’s your address?',
        whatsYourSSN: 'What are the last four digits of your Social Security Number?',
        noPersonalChecks: 'Don’t worry, no personal credit checks here!',
        whatsYourPhoneNumber: 'What’s your phone number?',
        weNeedThisToVerify: 'We need this to verify your wallet.',
    },
    businessInfoStep: {
        businessInfo: 'Company info',
        enterTheNameOfYourBusiness: "What's the name of your company?",
        businessName: 'Legal company name',
        enterYourCompanyTaxIdNumber: "What's your company’s Tax ID number?",
        taxIDNumber: 'Tax ID number',
        taxIDNumberPlaceholder: '9 digits',
        enterYourCompanyWebsite: "What's your company’s website?",
        companyWebsite: 'Company website',
        enterYourCompanyPhoneNumber: "What's your company’s phone number?",
        enterYourCompanyAddress: "What's your company’s address?",
        selectYourCompanyType: 'What type of company is it?',
        companyType: 'Company type',
        incorporationType: {
            LLC: 'LLC',
            CORPORATION: 'Corp',
            PARTNERSHIP: 'Partnership',
            COOPERATIVE: 'Cooperative',
            SOLE_PROPRIETORSHIP: 'Sole proprietorship',
            OTHER: 'Other',
        },
        selectYourCompanyIncorporationDate: "What's your company’s incorporation date?",
        incorporationDate: 'Incorporation date',
        incorporationDatePlaceholder: 'Start date (yyyy-mm-dd)',
        incorporationState: 'Incorporation state',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: 'Which state was your company incorporated in?',
        letsDoubleCheck: "Let's double check that everything looks right.",
        companyAddress: 'Company address',
        listOfRestrictedBusinesses: 'list of restricted businesses',
        confirmCompanyIsNot: 'I confirm that this company is not on the',
        businessInfoTitle: 'Business info',
        legalBusinessName: 'Legal business name',
        whatsTheBusinessName: "What's the business name?",
        whatsTheBusinessAddress: "What's the business address?",
        whatsTheBusinessContactInformation: "What's the business contact information?",
        whatsTheBusinessRegistrationNumber: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return "What's the Company Registration Number (CRN)?";
                default:
                    return "What's the business registration number?";
            }
        },
        whatsTheBusinessTaxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'What’s the Employer Identification Number (EIN)?';
                case CONST.COUNTRY.CA:
                    return 'What’s the Business Number (BN)?';
                case CONST.COUNTRY.GB:
                    return 'What’s the VAT Registration Number (VRN)?';
                case CONST.COUNTRY.AU:
                    return 'What’s the Australian Business Number (ABN)?';
                default:
                    return 'What’s the EU VAT number?';
            }
        },
        whatsThisNumber: "What's this number?",
        whereWasTheBusinessIncorporated: 'Where was the business incorporated?',
        whatTypeOfBusinessIsIt: 'What type of business is it?',
        whatsTheBusinessAnnualPayment: "What's the business's annual payment volume?",
        whatsYourExpectedAverageReimbursements: "What's your expected average reimbursement amount?",
        registrationNumber: 'Registration number',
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
                    return 'EU VAT';
            }
        },
        businessAddress: 'Business address',
        businessType: 'Business type',
        incorporation: 'Incorporation',
        incorporationCountry: 'Incorporation country',
        incorporationTypeName: 'Incorporation type',
        businessCategory: 'Business category',
        annualPaymentVolume: 'Annual payment volume',
        annualPaymentVolumeInCurrency: (currencyCode: string) => `Annual payment volume in ${currencyCode}`,
        averageReimbursementAmount: 'Average reimbursement amount',
        averageReimbursementAmountInCurrency: (currencyCode: string) => `Average reimbursement amount in ${currencyCode}`,
        selectIncorporationType: 'Select incorporation type',
        selectBusinessCategory: 'Select business category',
        selectAnnualPaymentVolume: 'Select annual payment volume',
        selectIncorporationCountry: 'Select incorporation country',
        selectIncorporationState: 'Select incorporation state',
        selectAverageReimbursement: 'Select average reimbursement amount',
        selectBusinessType: 'Select business type',
        findIncorporationType: 'Find incorporation type',
        findBusinessCategory: 'Find business category',
        findAnnualPaymentVolume: 'Find annual payment volume',
        findIncorporationState: 'Find incorporation state',
        findAverageReimbursement: 'Find average reimbursement amount',
        findBusinessType: 'Find business type',
        error: {
            registrationNumber: 'Please provide a valid registration number',
            taxIDEIN: (country: string) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return 'Please provide a valid Employer Identification Number (EIN)';
                    case CONST.COUNTRY.CA:
                        return 'Please provide a valid Business Number (BN)';
                    case CONST.COUNTRY.GB:
                        return 'Please provide a valid VAT Registration Number (VRN)';
                    case CONST.COUNTRY.AU:
                        return 'Please provide a valid Australian Business Number (ABN)';
                    default:
                        return 'Please provide a valid EU VAT number';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName: string) => `Do you own 25% or more of ${companyName}?`,
        doAnyIndividualOwn25percent: (companyName: string) => `Do any individuals own 25% or more of ${companyName}?`,
        areThereMoreIndividualsWhoOwn25percent: (companyName: string) => `Are there more individuals who own 25% or more of ${companyName}?`,
        regulationRequiresUsToVerifyTheIdentity: 'Regulation requires us to verify the identity of any individual who owns more than 25% of the business.',
        companyOwner: 'Business owner',
        enterLegalFirstAndLastName: "What's the owner's legal name?",
        legalNameSubtitle: "Please enter the owner's full legal name as it appears on their ID.",
        legalFirstName: 'Legal first name',
        legalLastName: 'Legal last name',
        enterTheDateOfBirthOfTheOwner: "What's the owner's date of birth?",
        enterTheSSN: "What are the last 4 digits of the owner's Social Security Number?",
        dontWorry: "Don't worry, we don't do any personal credit checks!",
        enterTheOwnersAddress: "What's the owner's address?",
        letsDoubleCheck: 'Let’s double check that everything looks right.',
        legalName: 'Legal name',
        address: 'Address',
        byAddingThisBankAccount: "By adding this bank account, you confirm that you've read, understand, and accept",
        owners: 'Owners',
    },
    ownershipInfoStep: {
        ownerInfo: 'Owner info',
        businessOwner: 'Business owner',
        signerInfo: 'Signer info',
        doYouOwn: (companyName: string) => `Do you own 25% or more of ${companyName}?`,
        doesAnyoneOwn: (companyName: string) => `Do any individuals own 25% or more of ${companyName}?`,
        regulationsRequire: 'Regulations require us to verify the identity of any individual who owns more than 25% of the business.',
        legalFirstName: 'Legal first name',
        legalLastName: 'Legal last name',
        whatsTheOwnersName: "What's the owner's legal name?",
        whatsYourName: "What's your legal name?",
        whatPercentage: 'What percentage of the business belongs to the owner?',
        whatsYoursPercentage: 'What percentage of the business do you own?',
        ownership: 'Ownership',
        whatsTheOwnersDOB: "What's the owner's date of birth?",
        whatsYourDOB: "What's your date of birth?",
        whatsTheOwnersAddress: "What's the owner's address?",
        whatsYourAddress: "What's your address?",
        whatsTheOwnersSSN: "What's the owner's Social Security Number?",
        whatsYourSSN: 'What is your Social Security Number?',
        whatsYourNationality: 'What is your country of citizenship?',
        whatsTheOwnersNationality: "What's the owner's country of citizenship?",
        countryOfCitizenship: 'Country of citizenship',
        dontWorry: "Don't worry, we don't do any personal credit checks!",
        whyDoWeAsk: 'Why do we ask for this?',
        letsDoubleCheck: 'Let’s double check that everything looks right.',
        legalName: 'Legal name',
        ownershipPercentage: 'Ownership percentage',
        areThereOther: (companyName: string) => `Are there other individuals who own 25% or more of ${companyName}?`,
        owners: 'Owners',
        addCertified: 'Add a certified org chart that shows the beneficial owners',
        regulationRequiresChart: 'Regulation requires us to collect a certified copy of the ownership chart that shows every individual or entity who owns 25% or more of the business.',
        uploadEntity: 'Upload entity ownership chart',
        noteEntity: 'Note: Entity ownership chart must be signed by your accountant, legal counsel, or notarized.',
        certified: 'Certified entity ownership chart',
        selectCountry: 'Select country',
        findCountry: 'Find country',
        address: 'Address',
        chooseFile: 'Choose file',
        uploadDocuments: 'Upload additional documentation',
        pleaseUpload: 'Please upload additional documentation below to help us verify your identity as a direct or indirect owner of 25% or more of the business entity.',
        acceptedFiles: 'Accepted file formats: PDF, PNG, JPEG. Total file size for each section cannot exceed 5 MB.',
        proofOfBeneficialOwner: 'Proof of beneficial owner',
        proofOfBeneficialOwnerDescription:
            "Please provide a signed attestation and org chart from a public accountant, notary, or lawyer verifying ownership of 25% or more of the business. It must be dated within the last three months and include the signer's license number.",
        proofOfBeneficialOwnerDescriptionCA:
            'Please provide your Schedule 50 (Shareholder Information) from your most recent T2 corporate income tax return, showing every individual who owns 25% or more of the business.',
        copyOfID: 'Copy of ID for beneficial owner',
        copyOfIDDescription: "Examples: Passport, driver's license, etc.",
        proofOfAddress: 'Address proof for beneficial owner',
        proofOfAddressDescription: 'Examples: Utility bill, rental agreement, etc.',
        codiceFiscale: 'Codice fiscale/Tax ID',
        codiceFiscaleDescription:
            'Please upload a video of a site visit or a recorded call with the signing officer. The officer must provide: full name, date of birth, company name, registered number, fiscal code number, registered address, nature of business and purpose of account.',
    },
    completeVerificationStep: {
        completeVerification: 'Complete verification',
        confirmAgreements: 'Please confirm the agreements below.',
        certifyTrueAndAccurate: 'I certify that the information provided is true and accurate',
        certifyTrueAndAccurateError: 'Please certify that the information is true and accurate',
        isAuthorizedToUseBankAccount: 'I am authorized to use this business bank account for business spend',
        isAuthorizedToUseBankAccountError: 'You must be a controlling officer with authorization to operate the business bank account',
        termsAndConditions: 'terms and conditions',
    },
    connectBankAccountStep: {
        validateYourBankAccount: 'Validate your bank account',
        validateButtonText: 'Validate',
        validationInputLabel: 'Transaction',
        maxAttemptsReached: 'Validation for this bank account has been disabled due to too many incorrect attempts.',
        description: `Within 1-2 business days, we'll send three (3) small transactions to your bank account from a name like "Expensify, Inc. Validation".`,
        descriptionCTA: 'Please enter each transaction amount in the fields below. Example: 1.51.',
        letsChatText: 'Almost there! We need your help verifying a few last bits of information over chat. Ready?',
        enable2FATitle: 'Prevent fraud, enable two-factor authentication (2FA)',
        enable2FAText: 'We take your security seriously. Please set up 2FA now to add an extra layer of protection to your account.',
        secureYourAccount: 'Secure your account',
    },
    countryStep: {
        confirmBusinessBank: 'Confirm business bank account currency and country',
        confirmCurrency: 'Confirm currency and country',
        yourBusiness: 'Your business bank account currency must match your workspace currency.',
        youCanChange: 'You can change your workspace currency in your',
        findCountry: 'Find country',
        selectCountry: 'Select country',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `This bank account must be linked to a workspace. Go to <a href="${workspaceRoute}">Workspaces</a>, select your workspace, then navigate to Workflows > Payments > Add bank account.`,
        },
    },
    reimbursementIntentStep: {
        title: 'How do you usually wanna pay?',
        subtitle: "Don't worry, you can set up both ways later.",
        payViaExpensify: 'Pay via Expensify',
        payViaExpensifyDescription: 'Fast, secure, and easy',
        payViaABAFile: 'Pay elsewhere via ABA file',
        payViaABAFileDescription: 'For manual payments',
    },
    abaWithdrawalDetailsStep: {
        title: 'What are your account details?',
        bankUserIdentificationNumber: 'Bank user identification number',
        companyName: 'Company name',
        includeSelfBalancingTransaction: 'Include self-balancing transaction in the ABA file',
        error: {
            bankUserIdentificationNumber: 'Please enter a valid bank user identification number of up to 6 digits',
        },
    },
    bankInfoStep: {
        whatAreYour: 'What are your business bank account details?',
        letsDoubleCheck: 'Let’s double check that everything looks fine.',
        thisBankAccount: 'This bank account will be used for business payments on your workspace',
        accountNumber: 'Account number',
        accountHolderNameDescription: "Authorized signer's full name",
    },
    signerInfoStep: {
        signerInfo: 'Signer info',
        areYouDirector: (companyName: string) => `Are you a director at ${companyName}?`,
        regulationRequiresUs: 'Regulation requires us to verify if the signer has the authority to take this action on behalf of the business.',
        whatsYourName: "What's your legal name",
        fullName: 'Legal full name',
        whatsYourJobTitle: "What's your job title?",
        jobTitle: 'Job title',
        whatsYourDOB: "What's your date of birth?",
        uploadID: 'Upload ID and proof of address',
        personalAddress: 'Proof of personal address (e.g. utility bill)',
        letsDoubleCheck: 'Let’s double check that everything looks right.',
        legalName: 'Legal name',
        proofOf: 'Proof of personal address',
        enterOneEmail: (companyName: string) => `Enter the email of a director at ${companyName}`,
        regulationRequiresOneMoreDirector: 'Regulation requires at least one more director as a signer.',
        bothSignersMustBeOnIllionReport: "Both signers must be listed as directors on the company's illion report. They can't be any two people at the business.",
        signerMustBeOnIllionReport: "The director you add as a signer must be listed on the company's illion report.",
        hangTight: 'Hang tight...',
        enterTwoEmails: (companyName: string) => `Enter the emails of two directors at ${companyName}`,
        sendReminder: 'Send a reminder',
        chooseFile: 'Choose file',
        weAreWaiting: "We're waiting for others to verify their identities as directors of the business.",
        id: 'Copy of ID',
        proofOfDirectors: 'Proof of director(s)',
        proofOfDirectorsDescription: 'Examples: Oncorp Corporate Profile or Business Registration.',
        codiceFiscale: 'Codice Fiscale',
        codiceFiscaleDescription: 'Codice Fiscale for Signatories, Authorized Users and Beneficial Owners.',
        PDSandFSG: 'PDS, FSG + TMD disclosure paperwork',
        PDSandFSGDescription: Str.dedent(`
            Our partnership with Corpay utilizes an API connection to take advantage of their vast network of international banking partners to power Global Reimbursements in Expensify. As per Australian regulation we are providing you with Corpay's Financial Services Guide (FSG), Product Disclosure Statement (PDS) and Target Market Determination (TMD).

            Please read the FSG, PDS and TMD documents carefully as they contain full details and important information on the products and services Corpay offers. Retain these documents for future reference.
        `),
        pleaseUpload: 'Please upload additional documentation below to help us verify your identity as a director of the business.',
        enterSignerInfo: 'Enter signer info',
        thisStep: 'This step has been completed',
        isConnecting: (bankAccountLastFour: string | undefined, currency: string | undefined) =>
            `added a ${currency} bank account ending in ${bankAccountLastFour}. Enter your signer information as the director so this bank account can be used to pay employees.`,
        error: {
            emailsMustBeDifferent: 'Emails must be different',
        },
    },
    agreementsStep: {
        bankStatement: 'Bank statement',
        bankStatementDescription: "Please provide a recent bank statement, dated within the last three months, for the business bank account you're connecting.",
        agreements: 'Agreements',
        pleaseConfirm: 'Please confirm the agreements below',
        regulationRequiresUs: 'Regulation requires us to verify the identity of any individual who owns more than 25% of the business.',
        iAmAuthorized: 'I am authorized to use the business bank account for business spend.',
        iCertify: 'I certify that the information provided is true and accurate.',
        iAcceptTheTermsAndConditions: `I accept the <a href="https://www.corpay.com/cross-border/terms">terms and conditions</a>.`,
        iAcceptTheTermsAndConditionsAccessibility: 'I accept the terms and conditions.',
        accept: 'Accept and add bank account',
        iConsentToThePrivacyNotice: 'I consent to the <a href="https://www.corpay.com/privacy-policy">privacy notice</a>.',
        iConsentToThePrivacyNoticeAccessibility: 'I consent to the privacy notice.',
        error: {
            authorized: 'You must be a controlling officer with authorization to operate the business bank account',
            certify: 'Please certify that the information is true and accurate',
            consent: 'Please consent to the privacy notice',
        },
    },
    docusignStep: {
        subheader: 'Docusign Form',
        pleaseComplete:
            'Please complete the ACH authorization form with the Docusign link below and then upload that signed copy here so we can withdraw funds directly from your bank account',
        pleaseCompleteTheBusinessAccount: 'Please complete the Business Account Application Direct Debit Arrangement',
        pleaseCompleteTheDirect:
            'Please complete the Direct Debit Arrangement using the Docusign link below and then upload that signed copy here so we can withdraw funds directly from your bank account.',
        takeMeTo: 'Take me to Docusign',
        uploadAdditional: 'Upload additional documentation',
        pleaseUpload: 'Please upload the DEFT form and Docusign signature page',
        pleaseUploadTheDirect: 'Please upload the Direct Debit Arrangements and Docusign signature page',
    },
    finishStep: {
        letsFinish: "Let's finish in chat!",
        thanksFor:
            "Thanks for those details. A dedicated support agent will now review your information. We'll circle back if we need anything else from you, but in the meantime, feel free to reach out to us with any questions.",
        iHaveA: 'I have a question',
        enable2FA: 'Enable two-factor authentication (2FA) to prevent fraud',
        weTake: 'We take your security seriously. Please set up 2FA now to add an extra layer of protection to your account.',
        secure: 'Secure your account',
    },
    documentsStep: {
        beforeYouGo: 'Before you go, we need some documents to verify some things',
        subheader: 'Verification',
        verificationFailed: "The verification failed, so we'll need some extra documents to verify you and your business.",
        taxIDVerification: 'Tax ID Verification',
        taxIDVerificationDescription: Str.dedent(`
            Please upload one of the following files:
            • IRS TIN/EIN Assignment Letter
            • IRS TIN/EIN Application confirmation (Normally states "Congratulations! The EIN has been successfully assigned")
            • IRS tax exemption letter that lists your company name and EIN`),
        nameChangeDocument: 'Name Change Document',
        nameChangeDocumentDescription: 'If your company’s name has changed since filing for the TIN/EIN we need this document to verify the Tax ID number you provided',
        companyAddressVerification: 'Company address verification',
        companyAddressVerificationDescription: Str.dedent(`
            Please upload one of the following files:
            • Recent utility bill showing company name and address
            • Bank Statement showing company name and address
            • Current Lease/Rental Agreement including the signature page showing your company name and current address
            • Insurance Statement showing company name and address
            • TIN assignment doc showing company name and address
            • Business tax return (most current) showing company name and address`),
        userAddressVerification: 'Address verification',
        userAddressVerificationDescription: Str.dedent(`
            Please upload one of the following files:
            • Voter Registration Card
            • Driver's License
            • Bank Statement
            • Utility Bill`),
        userDOBVerification: 'Date of birth verification',
        userDOBVerificationDescription: 'Please upload a US issued ID',
        finishViaChat: 'Finish via chat',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: 'One moment',
        explanationLine: "We’re taking a look at your information. You'll be able to continue with next steps shortly.",
    },
    session: {
        offlineMessageRetry: "Looks like you're offline. Please check your connection and try again.",
    },
    flightBookingCard: {
        outbound: 'Outbound',
        return: 'Return',
        legOfTrip: ({legNumber, legCount}: {legNumber: number; legCount: number}) => `Flight ${legNumber} of ${legCount}`,
        route: ({origin, destination}: {origin: string; destination: string}) => `${origin} → ${destination}`,
        times: ({departure, arrival}: {departure: string; arrival: string}) => `${departure} → ${arrival}`,
        wholeTripPrices: 'Prices are for the whole trip',
        wholeTripWithPickedFlightsPrices: 'Prices are for the whole trip, including the flights you picked',
        outboundPick: ({flightNumbers, fareName}: {flightNumbers: string; fareName: string}) => `Outbound: ${flightNumbers} · ${fareName}`,
        fromPrice: ({price}: {price: string}) => `from ${price}`,
        fareCount: ({count}: {count: number}) => ({
            one: '1 fare',
            other: `${count} fares`,
        }),
        nonstop: 'Nonstop',
        stopCount: ({count}: {count: number}) => ({
            one: '1 stop',
            other: `${count} stops`,
        }),
        operatedBy: ({airlines}: {airlines: string}) => `Operated by ${airlines}`,
        stopsIn: ({count, airports}: {count: number; airports: string}) => ({
            one: `1 stop in ${airports}`,
            other: `${count} stops in ${airports}`,
        }),
        airportChange: ({arrival, departure}: {arrival: string; departure: string}) => `Change airports: land at ${arrival}, leave from ${departure}`,
        arrivalDayOffset: ({count}: {count: number}) => `+${count}`,
        arrivesDaysLater: ({count}: {count: number}) => ({
            one: 'Arrives 1 day later',
            other: `Arrives ${count} days later`,
        }),
        showAllFlights: ({count}: {count: number}) => ({
            one: 'Show 1 flight',
            other: `Show all ${count} flights`,
        }),
        showFewerFlights: 'Show fewer flights',
        sameFareAsOutbound: 'Same fare as outbound',
        overPolicy: 'Over policy',
        fareReply: ({option, flight, fareName, price}: {option: number; flight: string; fareName: string; price: string}) => `Option ${option}: ${flight}, ${fareName}, ${price}`,
        reviewTrip: 'Review your trip',
        priceChanged: ({previousTotal, total}: {previousTotal: string; total: string}) => `The airline changed the price from ${previousTotal} to ${total}.`,
        traveler: 'Traveler',
        payWith: 'Pay with',
        paymentCard: ({cardName, lastFour}: {cardName: string; lastFour: string}) => `${cardName} ending in ${lastFour}`,
        bags: 'Bags',
        changes: 'Changes',
        refunds: 'Refunds',
        policy: 'Policy',
        withinPolicy: 'Within policy',
        fare: 'Fare',
        taxes: 'Taxes',
        fees: 'Fees',
        bookFor: ({total}: {total: string}) => `Book for ${total}`,
        changeFlights: 'Change flights',
        changeFlightsReply: 'I want to pick different flights',
        booked: 'Booked',
        bookingInProgress: 'Booking in progress',
        awaitingApproval: 'Awaiting approval',
        flightBooking: 'Flight booking',
        confirmationNumber: 'Confirmation number',
        showFullMessage: 'Show full message',
        hideFullMessage: 'Hide full message',
    },
    travel: {
        header: 'Book travel',
        title: 'Travel smart',
        subtitle: 'Use Expensify Travel to get the best travel offers and manage all your business expenses in one place.',
        features: {
            saveMoney: 'Save money on your bookings',
            alerts: 'Get realtime alerts if your travel plans change',
        },
        bookTravel: 'Book travel',
        bookDemo: 'Book demo',
        bookADemo: 'Book a demo',
        toLearnMore: ' to learn more.',
        approval: {
            decision: {
                approved: (bookingTitle?: string) => (bookingTitle ? `approved ${bookingTitle}` : `approved a booking`),
                rejected: (bookingTitle?: string) => (bookingTitle ? `rejected ${bookingTitle}` : `rejected a booking`),
                wasApproved: (bookingTitle?: string) => (bookingTitle ? `${bookingTitle} was approved` : `A booking was approved`),
                wasRejected: (bookingTitle?: string) => (bookingTitle ? `${bookingTitle} was rejected` : `A booking was rejected`),
                autoApproved: (bookingTitle?: string) => (bookingTitle ? `${bookingTitle} was approved automatically` : `A booking was approved automatically`),
                canceled: (bookingTitle?: string) =>
                    bookingTitle ? `${bookingTitle} was canceled because it wasn't approved in time` : `A booking was canceled because it wasn't approved in time`,
            },
            status: {
                outstanding: 'Outstanding',
                approved: 'Approved',
                rejected: 'Rejected',
                canceled: 'Canceled',
            },
            deadline: {
                softApproval: (time: string) => `Auto-approves in ${time}. Free cancellation until then.`,
                hardApproval: (time: string) => `Auto-cancels in ${time} if not approved.`,
                passed: 'The approval deadline has passed.',
            },
            genericError: "Couldn't update this booking. Please try again.",
            noLongerNeedsApproval: 'This booking no longer needs your approval.',
            approveAll: 'Approve all',
            rejectBookingTitle: 'Reject booking',
            rejectBookingDescription: "Let them know why this booking won't fly.",
            rejectReasonOptional: 'Rejection reason (optional)',
        },
        termsAndConditions: {
            header: 'Before we continue...',
            title: 'Review terms & conditions',
            label: 'I agree to the terms & conditions',
            subtitle: `Please agree to the Expensify Travel <a href="${CONST.TRAVEL_TERMS_URL}">terms & conditions</a>.`,
            error: 'You must agree to the Expensify Travel terms & conditions to continue',
            defaultWorkspaceError:
                'You need to set a default workspace to enable Expensify Travel. Go to Settings > Workspaces > click the three vertical dots next to a workspace > Set as default workspace, then try again!',
        },
        flight: 'Flight',
        flightDetails: {
            passenger: 'Passenger',
            layover: (layover: string) => `<muted-text-label>You have a <strong>${layover} layover</strong> before this flight</muted-text-label>`,
            takeOff: 'Take-off',
            landing: 'Landing',
            seat: 'Seat',
            class: 'Cabin Class',
            recordLocator: 'Record locator',
            cabinClasses: {
                unknown: 'Unknown',
                economy: 'Economy',
                premiumEconomy: 'Premium Economy',
                business: 'Business',
                first: 'First',
            },
        },
        hotel: 'Hotel',
        hotelDetails: {
            guest: 'Guest',
            checkIn: 'Check-in',
            checkOut: 'Check-out',
            roomType: 'Room type',
            cancellation: 'Cancellation policy',
            cancellationUntil: 'Free cancellation until',
            hotelLocalTime: "hotel's local time",
            confirmation: 'Confirmation number',
            cancellationPolicies: {
                unknown: 'Unknown',
                nonRefundable: 'Non-refundable',
                freeCancellationUntil: 'Free cancellation until',
                partiallyRefundable: 'Partially refundable',
            },
        },
        car: 'Car',
        carDetails: {
            rentalCar: 'Car rental',
            pickUp: 'Pick-up',
            dropOff: 'Drop-off',
            driver: 'Driver',
            carType: 'Car type',
            cancellation: 'Cancellation policy',
            cancellationUntil: 'Free cancellation until',
            freeCancellation: 'Free cancellation',
            confirmation: 'Confirmation number',
        },
        train: 'Rail',
        trainDetails: {
            passenger: 'Passenger',
            departs: 'Departs',
            arrives: 'Arrives',
            coachNumber: 'Coach number',
            seat: 'Seat',
            fareDetails: 'Fare details',
            confirmation: 'Confirmation number',
        },
        viewTrip: 'View trip',
        modifyTrip: 'Modify trip',
        tripSupport: 'Trip support',
        tripDetails: 'Trip details',
        viewTripDetails: 'View trip details',
        trip: 'Trip',
        trips: 'Trips',
        bookingCount: ({count}: {count: number}) => ({
            one: '1 booking',
            other: `${count} bookings`,
        }),
        tripSummary: 'Trip summary',
        flightBooking: {
            roundTrip: 'Round trip',
            oneWay: 'One way',
            multiCity: 'Multi-city',
        },
        departs: 'Departs',
        errorMessage: 'Something went wrong. Please try again later.',
        phoneError: (phoneErrorMethodsRoute: string) => `<rbr>Please <a href="${phoneErrorMethodsRoute}">add a work email as your primary login</a> to book travel.</rbr>`,
        domainSelector: {
            headline: 'Which domain do you want to set up?',
            title: 'Domain',
            subtitle: 'Choose a domain for Expensify Travel setup.',
            recommended: 'Recommended',
        },
        workspaceAddress: {
            headline: "What's your business address?",
        },
        taxID: {
            headline: "What's your business tax ID?",
            title: 'Tax ID',
            subtitle: 'Enter your legal entity tax ID so we can set up travel billing in your local currency.',
            inputLabel: 'Legal entity tax ID',
            error: {
                required: 'Please enter your legal entity tax ID.',
            },
        },
        domainPermissionInfo: {
            title: 'Domain',
            restriction: (domain: string) =>
                `You don't have permission to enable Expensify Travel for the domain <strong>${domain}</strong>. You'll need to ask someone from that domain to enable travel instead.`,
            accountantInvitation: `If you're an accountant, consider joining the <a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">ExpensifyApproved! accountants program</a> to enable travel for this domain.`,
        },
        publicDomainError: {
            title: 'Get started with Expensify Travel',
            message: `You'll need to use your work email (e.g., name@company.com) with Expensify Travel, not your personal email (e.g., name@gmail.com).`,
        },
        blockedFeatureModal: {
            title: 'Expensify Travel has been disabled',
            message: `Your admin has turned off Expensify Travel. Please follow your company's booking policy for travel arrangements.`,
        },
        memberAccessDisabledModal: {
            title: 'Travel is turned off for you',
            message: 'Your workspace admin has turned off Expensify Travel for you. Reach out to your admin to get access.',
            adminMessage: 'Expensify Travel is turned off for you in this workspace. You can turn it on in Members > Travel access.',
        },
        defaultWorkspaceTravelDisabled: {
            title: "You can't book travel yet",
            message:
                "You're a member of a travel-enabled workspace, but it's not your default workspace. To book, please enable travel on your default workspace or switch your default workspace to one that is travel-enabled.",
        },
        verifyCompany: {
            title: "We're reviewing your request...",
            message: `We're running a few checks on our end to verify your account is ready for Expensify Travel. We'll be in touch shortly!`,
            confirmText: 'Got it',
            conciergeMessage: ({domain}: {domain: string}) => `Travel enablement failed for domain: ${domain}. Please review and enable travel for this domain.`,
        },
        updates: {
            bookingTicketed: (airlineCode: string, origin: string, destination: string, startDate: string, confirmationID = '') =>
                `Your flight ${airlineCode} (${origin} → ${destination}) on ${startDate} has been booked. Confirmation code: ${confirmationID}`,
            ticketVoided: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Your ticket for flight ${airlineCode} (${origin} → ${destination}) on ${startDate} has been voided.`,
            ticketRefunded: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Your ticket for flight ${airlineCode} (${origin} → ${destination}) on ${startDate} has been refunded or exchanged.`,
            flightCancelled: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Your flight ${airlineCode} (${origin} → ${destination}) on ${startDate}} has been canceled by the airline.`,
            flightScheduleChangePending: (airlineCode: string) => `The airline has proposed a schedule change for flight ${airlineCode}; we are awaiting confirmation.`,
            flightScheduleChangeClosed: (airlineCode: string, startDate?: string) => `Schedule change confirmed: flight ${airlineCode} now departs at ${startDate}.`,
            flightUpdated: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Your flight ${airlineCode} (${origin} → ${destination}) on ${startDate} has been updated.`,
            flightCabinChanged: (airlineCode: string, cabinClass?: string) => `Your cabin class has been updated to ${cabinClass} on flight ${airlineCode}.`,
            flightSeatConfirmed: (airlineCode: string) => `Your seat assignment on flight ${airlineCode} has been confirmed.`,
            flightSeatChanged: (airlineCode: string) => `Your seat assignment on flight ${airlineCode} has been changed.`,
            flightSeatCancelled: (airlineCode: string) => `Your seat assignment on flight ${airlineCode} was removed.`,
            paymentDeclined: 'Payment for your air booking failed. Please try again.',
            bookingCancelledByTraveler: (type: string, id = '') => `You cancelled your ${type} reservation ${id}.`,
            bookingCancelledByVendor: (type: string, id = '') => `The vendor cancelled your ${type} reservation ${id}.`,
            bookingRebooked: (type: string, id = '') => `Your ${type} reservation was re-booked. New confirmation #:${id}.`,
            bookingUpdated: (type: string) => `Your ${type} booking was updated. Review the new details in the itinerary.`,
            railTicketRefund: (origin: string, destination: string, startDate: string) =>
                `Your rail ticket for ${origin} → ${destination} on ${startDate} has been refunded. A credit will be processed.`,
            railTicketExchange: (origin: string, destination: string, startDate: string) => `Your rail ticket for ${origin} → ${destination} on ${startDate} has been exchanged.`,
            railTicketUpdate: (origin: string, destination: string, startDate: string) => `Your rail ticket for ${origin} → ${destination} on ${startDate} has been updated.`,
            defaultUpdate: (type: string) => `Your ${type} reservation was updated.`,
            hotelBooked: (hotelName: string, startDate: string) => `Your hotel reservation at ${hotelName} (check-in ${startDate}) has been booked.`,
            carBooked: (vendor: string, startDate: string) => `Your ${vendor} car rental (pick-up ${startDate}) has been booked.`,
            railTicketBooked: (origin: string, destination: string, startDate: string) => `Your rail ticket for ${origin} → ${destination} on ${startDate} has been booked.`,
            defaultBooked: (type: string) => `Your ${type} reservation has been booked.`,
        },
        nudge: {
            airfareManual:
                'Did you know you can book flights right in Expensify and still earn miles with your frequent flyer programs? Next time avoid the hassle of creating your expense manually and simply book via <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            airfareCard:
                'Did you know you can book flights right in Expensify and still earn miles with your frequent flyer programs? It automatically uploads receipts for you, too. Next time simply book via <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            hotelManual:
                'Did you know you can book hotel stays right in Expensify and still use your hotel loyalty programs? Next time avoid the hassle of creating your expense manually and simply book via <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelCard:
                'Did you know you can book hotel stays right in Expensify and still use your hotel loyalty programs? Next time simply book via <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelBlockManual:
                'Did you know you can book and manage group trips like this right in Expensify? Save yourself the hassle next time and try out our <a href="https://help.expensify.com/travel/hubs/event-management/">Travel Events</a> tool.',
            hotelBlockCard:
                'Did you know you can book and manage group trips like this right in Expensify? Save yourself the hassle next time and try out our <a href="https://help.expensify.com/travel/hubs/event-management/">Travel Events</a> tool.',
            carManual:
                'Did you know you can book car rentals right in Expensify and still use your rental car loyalty programs? Next time avoid the hassle of creating your expense manually and simply book via <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            carCard:
                'Did you know you can book car rentals right in Expensify and still use your rental car loyalty programs? Next time simply book via <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            railManual:
                'Did you know you can book train rides right in Expensify and still use your rail loyalty programs and railcards? Next time avoid the hassle of creating your expense manually and simply book via <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            railCard:
                'Did you know you can book train rides right in Expensify and still use your rail loyalty programs and railcards? It automatically uploads receipts for you, too. Next time simply book via <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
        },
        flightTo: 'Flight to',
        trainTo: 'Train to',
        carRental: ' car rental',
        nightIn: 'night in',
        nightsIn: 'nights in',
    },
    proactiveAppReview: {
        title: 'Enjoying New Expensify?',
        description: 'Let us know so we can help make your expensing experience even better.',
        positiveButton: 'Yeah!',
        negativeButton: 'Not really',
    },
    trialPaymentReminder: {
        title: 'Stay ahead of the deadline',
        subtitle: "Don't wait until the last minute, add your payment method today to ensure continuous access to your expenses on Expensify.",
        trialEndsInDays: () => ({
            one: 'Trial ends in 1 day',
            other: (pluralCount: number) => `Trial ends in ${pluralCount} days`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `Trial ends in ${hours}h : ${minutes}m : ${seconds}s`,
        closeButton: 'Close',
        addPaymentCardButton: 'Add payment card',
    },
    workspace: {
        common: {
            card: 'Cards',
            expensifyCard: 'Expensify Card',
            companyCards: 'Company cards',
            personalCards: 'Personal cards',
            workflows: 'Workflows',
            workspace: 'Workspace',
            findWorkspace: 'Find workspace',
            active: 'Active',
            archived: 'Archived',
            workspaceStatus: 'Workspace status',
            findDomain: 'Find domain',
            findRoom: 'Find room',
            emptyRoomsTitle: 'No rooms to show',
            emptyRoomsSubtitle: 'Rooms in this workspace will appear here.',
            emptyRoomsArchivedTitle: 'These rooms are archived',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">Unarchive this workspace</a> to use them again.</centered-text></muted-text>`,
            edit: 'Edit workspace',
            enabled: 'Enabled',
            disabled: 'Disabled',
            everyone: 'Everyone',
            delete: 'Delete workspace',
            settings: 'Settings',
            categories: 'Categories',
            vendors: 'Vendors',
            noVendorsFound: 'No vendors found',
            noVendorsFoundDescription: 'Add vendors in your accounting software and sync the connection again.',
            tags: 'Tags',
            customField1: 'Custom field 1',
            customField2: 'Custom field 2',
            customFieldHint: 'Add custom coding that applies to all spend from this member.',
            reports: 'Reports',
            reportFields: 'Report fields',
            invoiceFields: 'Invoice fields',
            reportTitle: 'Report title',
            reportField: 'Report field',
            taxes: 'Taxes',
            bill: 'Bill',
            bills: 'Bills',
            invoices: 'Invoices',
            perDiem: 'Per diem',
            travel: 'Travel',
            members: 'Members',
            rooms: 'Rooms',
            accounting: 'Accounting',
            hr: 'HR',
            recruiting: 'Recruiting',
            mcp: 'MCP',
            receiptPartners: 'Receipt partners',
            connections: 'Connections',
            rules: 'Rules',
            displayedAs: 'Displayed as',
            plan: 'Plan',
            profile: 'Overview',
            bankAccount: 'Bank account',
            testTransactions: 'Test transactions',
            issueAndManageCards: 'Issue and manage cards',
            reconcileCards: 'Reconcile cards',
            selectAll: 'Select all',
            selected: () => ({
                one: '1 selected',
                other: (count: number) => `${count} selected`,
            }),
            settlementFrequency: 'Settlement frequency',
            setAsDefault: 'Set as default workspace',
            defaultNote: `Receipts sent to ${CONST.EMAIL.RECEIPTS} will appear in this workspace.`,
            archive: 'Archive workspace',
            archiveConfirmation: 'Are you sure you want to archive this workspace?',
            archiveWithThirdPartyCardsConfirmation:
                'Are you sure you want to archive this workspace? This will unassign all credit cards from members and permanently delete any unsubmitted card expenses.',
            archiveWithExpensifyCardsConfirmation:
                'Are you sure you want to archive this workspace? This will set all Expensify Card limits to $0 and automatically decline any new purchase attempts.',
            archiveWorkspacesConfirmation: 'Are you sure you want to archive these workspaces?',
            archiveWorkspacesConfirmationWithConsequences: 'Are you sure you want to archive these workspaces? This will:',
            archiveConsequenceExpensifyCardLimits: 'Set all Expensify Card limits to $0',
            archiveConsequenceDeclinePurchases: 'Automatically decline any new purchase attempts',
            archiveConsequenceUnassignCards: 'Unassign all credit cards from members',
            archiveConsequenceDeleteCardExpenses: 'Permanently delete any unsubmitted card expenses',
            unarchive: 'Unarchive',
            unarchiveWorkspace: 'Unarchive workspace',
            unarchiveConfirmation: 'Are you sure you want to unarchive this workspace?',
            setAsDefaultShort: 'Set as default',
            exportMembers: 'Export members',
            archiveWorkspacesTitle: () => ({
                one: 'Archive 1 workspace?',
                other: (count: number) => `Archive ${count} workspaces?`,
            }),
            leaveWorkspacesTitle: () => ({
                one: 'Leave 1 workspace?',
                other: (count: number) => `Leave ${count} workspaces?`,
            }),
            leftWorkspacesTitle: (count: number, total: number) => `Left ${count} out of ${total} workspaces`,
            archivedWorkspacesTitle: (count: number, total: number) => `Archived ${count} out of ${total} workspaces`,
            archiveWorkspacesFailed: "You can't archive workspaces you don't own or that are already archived. Please check these, and try again.",
            exportedMembersWorkspacesTitle: (count: number, total: number) => `Exported members of ${count} out of ${total} workspaces`,
            exportMembersFailed: "You can't export members of workspaces where you can't manage members. Please check these, and try again.",
            deleteWorkspaceTitle: (workspaceName: string) => `Delete ${workspaceName}?`,
            deleteConfirmation: 'Are you sure you want to delete this workspace?',
            deleteWithCardsConfirmation: 'Are you sure you want to delete this workspace? This will remove all card feeds and assigned cards.',
            deleteOpenExpensifyCardsError: 'Your company still has Expensify Cards. Please <concierge-link>reach out to Concierge</concierge-link> to remove them.',
            deleteTravelBillingError: 'Your company still has Consolidated Travel Billing enabled.',
            outstandingBalanceWarning:
                'You have an outstanding balance that must be settled before deleting your last workspace. Please go to your subscription settings to resolve the payment.',
            settleBalance: 'Go to subscription',
            unavailable: 'Unavailable workspace',
            memberNotFound: 'Member not found. To invite a new member to the workspace, please use the invite button above.',
            notAuthorized: `You don't have access to this page. If you're trying to join this workspace, just ask the workspace owner to add you as a member. Something else? Reach out to ${CONST.EMAIL.CONCIERGE}.`,
            readOnlyActionTitle: 'Not so fast...',
            readOnlyActionPrompt: "Your workspace role can view these settings, but can't edit them.",
            noAccessActionPrompt: "Your workspace role doesn't have access to these settings. Ask an admin if you need it.",
            goToWorkspace: 'Go to workspace',
            duplicateWorkspace: 'Duplicate workspace',
            duplicateWorkspacePrefix: 'Duplicate',
            goToWorkspaces: 'Go to workspaces',
            clearFilter: 'Clear filter',
            workspaceName: 'Workspace name',
            workspaceOwner: 'Owner',
            keepMeAsAdmin: 'Keep me as an admin',
            workspaceType: 'Workspace type',
            workspaceAvatar: 'Workspace avatar',
            clientID: 'Client ID',
            clientIDInputHint: "Enter the client's unique identifier",
            mustBeOnlineToViewMembers: 'You need to be online in order to view members of this workspace.',
            moreFeatures: 'More features',
            requested: 'Requested',
            distanceRates: 'Distance rates',
            defaultDescription: 'One place for all your receipts and expenses.',
            descriptionHint: 'Share information about this workspace with all members.',
            welcomeNote: 'Please use Expensify to submit your receipts for reimbursement, thanks!',
            invitedYouToWorkspace: (inviterName: string, workspaceName: string) => `# ${inviterName} invited you to ${workspaceName}`,
            subscription: 'Subscription',
            markAsEntered: 'Mark as manually entered',
            markAsExported: 'Mark as exported',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}: ExportIntegrationSelectedParams) =>
                `Export to ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: "Let's double check that everything looks right.",
            lineItemLevel: 'Line-item level',
            reportLevel: 'Report level',
            topLevel: 'Top level',
            appliedOnExport: 'Not imported into Expensify, applied on export',
            shareNote: {
                preApproveJoinRequests: (domain: string) => `Pre-approve join requests from <strong>${domain}</strong>`,
                header: 'Share your workspace with other members',
                content: (adminsRoomLink: string) =>
                    `Share this QR code or copy the link below to make it easy for members to request access to your workspace. All requests to join the workspace will show up in the <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a> room for your review.`,
            },
            connectTo: (connectionName: AllConnectionName) => `Connect to ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            createNewConnection: 'Create new connection',
            reuseExistingConnection: 'Reuse existing connection',
            existingConnections: 'Existing connections',
            existingConnectionsDescription: (connectionName: AllConnectionName) =>
                `Since you've connected to ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} before, you can choose to reuse an existing connection or create a new one.`,
            lastSyncDate: (connectionName: string, formattedDate: string) => `${connectionName} - Last synced ${formattedDate}`,
            authenticationError: (connectionName: string) => `Can’t connect to ${connectionName} due to an authentication error.`,
            learnMore: 'Learn more',
            memberAlternateText: 'Submit and approve reports.',
            adminAlternateText: 'Manage reports and workspace settings.',
            auditorAlternateText: 'View and comment on reports.',
            guestAlternateText: 'Submit reports with limited visibility.',
            cardAdminAlternateText: 'Manage workspace cards.',
            peopleAdminAlternateText: 'Manage members and approval workflows.',
            paymentsAdminAlternateText: 'Manage workflow payments.',
            approveOnlyAlternateText: 'Approve reports only.',
            newRoles: 'New roles',
            adminRoles: 'Admin roles',
            otherRoles: 'Other roles',
            roleSelectorDescription: `Assign a role to manage a member's workspace permissions. <a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">Compare workspace roles</a>.`,
            roleSelectorFeedback: 'Not seeing the role you need?',
            roleSelectorFeedbackLink: 'Let us know',
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: 'Direct',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: 'None',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: 'Indirect',
            },
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return 'Workspace admin';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return 'Auditor';
                    case CONST.POLICY.ROLE.GUEST:
                        return 'Guest';
                    case CONST.POLICY.ROLE.EDITOR:
                        return 'Editor';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return 'Card admin';
                    case CONST.POLICY.ROLE.INTEGRATION_ADMIN:
                        return 'Integration admin';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return 'People admin';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return 'Payments admin';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return 'Approve-only';
                    case CONST.POLICY.ROLE.USER:
                        return 'Member';
                    default:
                        return 'Member';
                }
            },
            frequency: {
                manual: 'Manually',
                instant: 'Instant',
                immediate: 'Daily',
                trip: 'By trip',
                weekly: 'Weekly',
                semimonthly: 'Twice a month',
                monthly: 'Monthly',
            },
            budgetFrequency: {
                monthly: 'monthly',
                yearly: 'yearly',
            },
            budgetFrequencyUnit: {
                monthly: 'month',
                yearly: 'year',
            },
            budgetTypeForNotificationMessage: {
                tag: 'tag',
                category: 'category',
            },
            planType: 'Plan type',
            youCantDowngradeInvoicing:
                "You can't downgrade your plan on an invoiced subscription. To discuss or make changes to your subscription, reach out to your account manager or Concierge for help.",
            defaultCategory: 'Default category',
            viewTransactions: 'View transactions',
            policyExpenseChatName: (displayName: string) => `${displayName}'s expenses`,
            deepDiveExpensifyCard: `<muted-text-label>Expensify Card transactions will automatically export to an "Expensify Card Liability Account" created with <a href="${CONST.DEEP_DIVE_EXPENSIFY_CARD}">our integration</a>.</muted-text-label>`,
            travelBilling: 'Export Consolidated Travel Billing expenses as',
            travelBillingVendor: 'Travel vendor',
            travelBillingPayableAccount: 'Travel payable account',
        },
        createdForClient: {
            title: "You've created a workspace for your client!",
            description: 'Great news 🎉. Reach out to us if they need any help with the setup.',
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
            microsoftCopilot: {
                title: 'Microsoft Copilot',
            },
        },
        connections: {
            activeConnections: 'Active connections',
            otherConnections: 'Other connections',
            connectionIdentifier: ({label, value}: {label: string; value: string}) => `${label}: ${value}`,
            tabs: {
                [CONST.TAB.CONNECTIONS.ALL]: 'All',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: 'Accounting',
                [CONST.TAB.CONNECTIONS.PEOPLE]: 'HR & People',
                [CONST.TAB.CONNECTIONS.RECRUITING]: 'Recruiting',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: 'Receipts',
                [CONST.TAB.CONNECTIONS.AI]: 'AI & MCP',
            },
            findConnections: 'Find connections',
            configure: 'Configure',
            fix: 'Fix',
            active: 'Active',
            broken: 'Broken',
            brokenConnection: 'Cannot sync due to broken connection',
            replaceConnectionTitle: 'Replace connection?',
            offer: 'Offer',
            replaceConnectionPrompt: (connectionName: string) => `This will remove your current ${connectionName} connection.`,
            hrisListing: (providerName: string) => `${providerName} (HRIS)`,
            atsListing: (providerName: string) => `${providerName} (ATS)`,
            suggestIntegration: "Don't see yours? Suggest an integration, we'll look into it.",
            noResultsPrompt: '<muted-text><centered-text>Please adjust your search or <a href="#">suggest an integration</a>.</centered-text></muted-text>',
            allConnectedTitle: "You're all connected",
            allConnectedPrompt: '<muted-text><centered-text>Everything here is already connected. You can also <a href="#">suggest an integration</a>.</centered-text></muted-text>',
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
                subtitle: (organizationName: string) => (organizationName ? `Connected to ${organizationName}` : 'Automate travel and meal delivery expenses across your organization.'),
                sendInvites: 'Send invites',
                sendInvitesDescription: "These workspace members don't have an Uber for Business account yet. Unselect any members you do not wish to invite at this time.",
                confirmInvite: 'Confirm invite',
                manageInvites: 'Manage invites',
                confirm: 'Confirm',
                allSet: 'All set',
                readyToRoll: "You're ready to roll",
                takeBusinessRideMessage: 'Take a business ride and your Uber receipts will import into Expensify. Scoot!',
                all: 'All',
                linked: 'Linked',
                outstanding: 'Outstanding',
                status: {
                    resend: 'Resend',
                    invite: 'Invite',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: 'Linked',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: 'Pending',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: 'Suspended',
                },
                centralBillingAccount: 'Central billing account',
                centralBillingDescription: 'Choose where to import all Uber receipts.',
                invitationFailure: 'Failed to invite member to Uber for Business',
                autoInvite: 'Invite new workspace members to Uber for Business',
                autoRemove: 'Deactivate removed workspace members from Uber for Business',
                emptyContent: {
                    title: 'No outstanding invites',
                    subtitle: 'Huzzah! We looked high and low and couldn’t find any outstanding invites.',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>Set per diem rates to control daily employee spend. <a href="${CONST.DEEP_DIVE_PER_DIEM}">Learn more</a>.</muted-text>`,
            amount: 'Amount',
            deleteRates: () => ({
                one: 'Delete rate',
                other: 'Delete rates',
            }),
            deletePerDiemRate: 'Delete per diem rate',
            deleteRatesError: 'We couldn’t delete your per diem rates. Please try again.',
            findPerDiemRate: 'Find per diem rate',
            areYouSureDelete: () => ({
                one: 'Are you sure you want to delete this rate?',
                other: 'Are you sure you want to delete these rates?',
            }),
            emptyList: {
                title: 'Per diem',
                subtitle: 'Set per diem rates to control daily employee spend. Import rates from a spreadsheet to get started.',
            },
            requestEmptyList: {
                title: 'No per diem rates yet',
                subtitle: (workspaceName?: string) =>
                    workspaceName
                        ? `${workspaceName} doesn't have any per diem rates. Ask an admin to add some.`
                        : "This workspace doesn't have any per diem rates. Ask an admin to add some.",
                adminSubtitle: 'Add per diem rates to organize your spend.',
            },
            importPerDiemRates: 'Import per diem rates',
            editPerDiemRate: 'Edit per diem rate',
            editPerDiemRates: 'Edit per diem rates',
            editDestinationSubtitle: (destination: string) => `Updating this destination will change it for all ${destination} per diem subrates.`,
            editCurrencySubtitle: (destination: string) => `Updating this currency will change it for all ${destination} per diem subrates.`,
            missingPerDiemUnit: "Per diem isn't set up correctly on this workspace. Please reach out to Concierge for help.",
        },
        qbd: {
            companyFile: 'Company file',
            exportOutOfPocketExpensesDescription: 'Set how out-of-pocket expenses export to QuickBooks Desktop.',
            exportOutOfPocketExpensesCheckToggle: 'Mark checks as “print later”',
            exportDescription: 'Configure how Expensify data exports to QuickBooks Desktop.',
            date: 'Export date',
            exportInvoices: 'Export invoices to',
            exportExpensifyCard: 'Export Expensify Card transactions as',
            account: 'Account',
            accountDescription: 'Choose where to post journal entries.',
            accountsPayable: 'Accounts payable',
            accountsPayableDescription: 'Choose where to create vendor bills.',
            bankAccount: 'Bank account',
            notConfigured: 'Not configured',
            bankAccountDescription: 'Choose where to send checks from.',
            creditCardAccount: 'Credit card account',
            exportDate: {
                label: 'Export date',
                description: 'Use this date when exporting reports to QuickBooks Desktop.',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Export date',
                        description: 'Date the report was exported to QuickBooks Desktop.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            exportCheckDescription: "We'll create an itemized check for each Expensify report and send it from the bank account below.",
            exportJournalEntryDescription: "We'll create an itemized journal entry for each Expensify report and post it to the account below.",
            exportVendorBillDescription:
                "We'll create an itemized vendor bill for each Expensify report and add it to the account below. If this period is closed, we'll post to the 1st of the next open period.",
            outOfPocketTaxEnabledDescription:
                "QuickBooks Desktop doesn't support taxes on journal entry exports. As you have taxes enabled on your workspace, this export option is unavailable.",
            outOfPocketTaxEnabledError: 'Journal entries are unavailable when taxes are enabled. Please choose a different export option.',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Credit card',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Vendor bill',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Journal entry',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Check',

                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]:
                    "We'll create an itemized check for each Expensify report and send it from the bank account below.",
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    "We'll automatically match the merchant name on the credit card transaction to any corresponding vendors in QuickBooks. If no vendors exist, we'll create a 'Credit Card Misc.' vendor for association.",
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    "We'll create an itemized vendor bill for each Expensify report with the date of the last expense, and add it to the account below. If this period is closed, we'll post to the 1st of the next open period.",

                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Choose where to export credit card transactions.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Choose a vendor to apply to all credit card transactions.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: 'Choose where to send checks from.',

                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Vendor bills are unavailable when locations are enabled. Please choose a different export option.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Checks are unavailable when locations are enabled. Please choose a different export option.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Journal entries are unavailable when taxes are enabled. Please choose a different export option.',
            },
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Add the account in QuickBooks Desktop and sync the connection again',
            noVendorsFoundDescription: 'Please add vendors in QuickBooks Desktop and sync the connection again',
            qbdSetup: 'QuickBooks Desktop setup',
            requiredSetupDevice: {
                title: "Can't connect from this device",
                body1: "You'll need to setup this connection from the computer that hosts your QuickBooks Desktop company file.",
                body2: "Once you're connected, you'll be able to sync and export from anywhere.",
            },
            setupPage: {
                title: 'Open this link to connect',
                body: 'To complete setup, open the following link on the computer where QuickBooks Desktop is running.',
                setupErrorTitle: 'Something went wrong',
                setupErrorBody: (conciergeLink: string) =>
                    `<muted-text><centered-text>The QuickBooks Desktop connection isn't working at the moment. Please try again later or <a href="${conciergeLink}">reach out to Concierge</a> if the problem persists.</centered-text></muted-text>`,
            },
            importDescription: 'Choose which coding configurations to import from QuickBooks Desktop to Expensify.',
            classes: 'Classes',
            items: 'Items',
            customers: 'Customers/projects',
            exportCompanyCardsDescription: 'Set how company card purchases export to QuickBooks Desktop.',
            defaultVendorDescription: 'Set a default vendor that will apply to all credit card transactions upon export.',
            accountsDescription: 'Your QuickBooks Desktop chart of accounts will import into Expensify as categories.',
            accountsSwitchTitle: 'Choose to import new accounts as enabled or disabled categories.',
            accountsSwitchDescription: 'Enabled categories will be available for members to select when creating their expenses.',
            classesDescription: 'Choose how to handle QuickBooks Desktop classes in Expensify.',
            tagsDisplayedAsDescription: 'Line item level',
            reportFieldsDisplayedAsDescription: 'Report level',
            customersDescription: 'Choose how to handle QuickBooks Desktop customers/projects in Expensify.',
            advancedConfig: {
                autoSyncDescription: 'Expensify will automatically sync with QuickBooks Desktop every day.',
                createEntities: 'Auto-create entities',
                createEntitiesDescription: "Automatically create employees' vendor records in QuickBooks Desktop if they don't exist already.",
                fxExpenseAccount: 'Currency conversion fee account',
                fxExpenseAccountDescription:
                    "When your company covers the currency conversion cost on a reimbursement paid abroad, we'll add it to the export as an extra line coded to this account.",
            },
            itemsDescription: 'Choose how to handle QuickBooks Desktop items in Expensify.',
            accountingMethods: {
                label: 'When to Export',
                description: 'Choose when to export the expenses:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
        },
        qbo: {
            connectedTo: 'Connected to',
            entity: 'Entity',
            entitySelectDescription: 'Select the entity to sync with this workspace.',
            connectNewEntity: 'Connect a new entity',
            importDescription: (integrationName = 'QuickBooks Online') => `Choose which coding configurations to import from ${integrationName} to Expensify.`,
            classes: 'Classes',
            locations: 'Locations',
            customers: 'Customers/projects',
            items: 'Items',
            accountsDescription: (integrationName = 'QuickBooks Online') => `Your ${integrationName} chart of accounts will import into Expensify as categories.`,
            accountsSwitchTitle: 'Choose to import new accounts as enabled or disabled categories.',
            accountsSwitchDescription: 'Enabled categories will be available for members to select when creating their expenses.',
            classesDescription: (integrationName = 'QuickBooks Online') => `Choose how to handle ${integrationName} classes in Expensify.`,
            customersDescription: (integrationName = 'QuickBooks Online') => `Choose how to handle ${integrationName} customers/projects in Expensify.`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `Choose how to handle ${integrationName} locations in Expensify.`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `Choose how to handle ${integrationName} items in Expensify.`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `Choose how to handle ${integrationName} taxes in Expensify.`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} does not support Locations at the line-level for Checks or Vendor Bills. If you'd like to have locations at the line-level, make sure you are using Journal Entries and Credit/Debit Card expenses.`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') =>
                `${integrationName} doesn't support taxes on journal entries. Please change your export option to vendor bill or check.`,
            exportDescription: (integrationName = 'QuickBooks Online') => `Configure how Expensify data exports to ${integrationName}.`,
            date: 'Export date',
            exportInvoices: 'Export invoices to',
            exportExpensifyCard: 'Export Expensify Card transactions as',
            exportDate: {
                label: 'Export date',
                description: (integrationName = 'QuickBooks Online') => `Use this date when exporting reports to ${integrationName}.`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Export date',
                        description: (integrationName = 'QuickBooks Online') => `Date the report was exported to ${integrationName}.`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            receivable: 'Accounts receivable', // This is an account name that will come directly from QBO, so I don't know why we need a translation for it. It should take whatever the name of the account is in QBO. Leaving this note for CS.
            archive: 'Accounts receivable archive', // This is an account name that will come directly from QBO, so I don't know why we need a translation for it. It should take whatever the name of the account is in QBO. Leaving this note for CS.
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `Use this account when exporting invoices to ${integrationName}.`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `Set how company card purchases export to ${integrationName}.`,
            vendor: 'Vendor',
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `Set how out-of-pocket expenses export to ${integrationName}.`,
            exportCheckDescription: "We'll create an itemized check for each Expensify report and send it from the bank account below.",
            exportJournalEntryDescription: "We'll create an itemized journal entry for each Expensify report and post it to the account below.",
            exportVendorBillDescription:
                "We'll create an itemized vendor bill for each Expensify report and add it to the account below. If this period is closed, we'll post to the 1st of the next open period.",
            account: 'Account',
            accountDescription: 'Choose where to post journal entries.',
            accountsPayable: 'Accounts payable',
            accountsPayableDescription: 'Choose where to create vendor bills.',
            bankAccount: 'Bank account',
            notConfigured: 'Not configured',
            bankAccountDescription: 'Choose where to send checks from.',
            creditCardAccount: 'Credit card account',
            travelBillingDescription: (integrationName = 'QuickBooks Online') => `Travel expenses will export as credit card charges to the ${integrationName} account specified below.`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} doesn't support locations on vendor bill exports when locations are imported as tags. As you have locations imported as tags on your workspace, this export option is unavailable.`,
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} doesn't support taxes on journal entry exports. As you have taxes enabled on your workspace, this export option is unavailable.`,
            outOfPocketTaxEnabledError: 'Journal entries are unavailable when taxes are enabled. Please choose a different export option.',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `Expensify will automatically sync with ${integrationName} every day.`,
                inviteEmployees: 'Invite employees',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') => `Import ${integrationName} employee records and invite employees to this workspace.`,
                createEntities: 'Auto-create entities',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') =>
                    `Automatically create employees' vendor records in ${integrationName} if they don't exist already, and auto-create customers when exporting invoices.`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') =>
                    `Any time a report is paid using Expensify ACH, the corresponding bill payment will be created in the ${integrationName} account below.`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `${integrationName} bill payment account`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `${integrationName} invoice collections account`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') => `Choose where to pay bills from and we'll create the payment in ${integrationName}.`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') => `Choose where to receive invoice payments and we'll create the payment in ${integrationName}.`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `${integrationName} currency conversion fee account`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') =>
                    `When your company covers the currency conversion cost on a payment made abroad, we'll post that cost to this account in ${integrationName} as a journal entry.`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `We'll automatically match the merchant name on the debit card transaction to any corresponding vendors in ${integrationName}. If no vendors exist, we'll create a 'Debit Card Misc.' vendor for association.`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `We'll automatically match the merchant name on the credit card transaction to any corresponding vendors in ${integrationName}. If no vendors exist, we'll create a 'Credit Card Misc.' vendor for association.`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: 'Debit card',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Credit card',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Vendor bill',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Journal entry',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Check',

                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    "We'll create an itemized vendor bill for each Expensify report with the date of the last expense, and add it to the account below. If this period is closed, we'll post to the 1st of the next open period.",

                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: 'Choose where to export debit card transactions.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Choose where to export credit card transactions.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Choose a vendor to apply to all credit card transactions.',

                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]: 'Vendor bills are unavailable when locations are enabled. Please choose a different export option.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Checks are unavailable when locations are enabled. Please choose a different export option.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]: 'Journal entries are unavailable when taxes are enabled. Please choose a different export option.',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Choose a valid account for vendor bill export',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Choose a valid account for journal entry export',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Choose a valid account for check export',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `To use vendor bill export, set up an accounts payable account in ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') =>
                    `To use journal entry export, set up a journal account in ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') => `To use check export, set up a bank account in ${integrationName}`,
            },
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `Add the account in ${integrationName} and sync the connection again.`,
            accountingMethods: {
                label: 'When to Export',
                description: 'Choose when to export the expenses:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
        },
        workspaceList: {
            joinNow: 'Join now',
            askToJoin: 'Ask to join',
        },
        xero: {
            organization: 'Xero organization',
            organizationDescription: "Choose the Xero organization that you'd like to import data from.",
            importDescription: 'Choose which coding configurations to import from Xero to Expensify.',
            accountsDescription: 'Your Xero chart of accounts will import into Expensify as categories.',
            accountsSwitchTitle: 'Choose to import new accounts as enabled or disabled categories.',
            accountsSwitchDescription: 'Enabled categories will be available for members to select when creating their expenses.',
            trackingCategories: 'Tracking categories',
            trackingCategoriesDescription: 'Choose how to handle Xero tracking categories in Expensify.',
            mapTrackingCategoryTo: (categoryName: string) => `Map Xero ${categoryName} to`,
            mapTrackingCategoryToDescription: (categoryName: string) => `Choose where to map ${categoryName} when exporting to Xero.`,
            customers: 'Re-bill customers',
            customersDescription: 'Choose whether to re-bill customers in Expensify. Your Xero customer contacts can be tagged to expenses, and will export to Xero as a sales invoice.',
            taxesDescription: 'Choose how to handle Xero taxes in Expensify.',
            notImported: 'Not imported',
            notConfigured: 'Not configured',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Xero contact default',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: 'Tags',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: 'Report fields',
            },
            exportDescription: 'Configure how Expensify data exports to Xero.',
            purchaseBill: 'Purchase bill',
            exportDeepDiveCompanyCard: 'Exported expenses will post as bank transactions to the Xero bank account below, and transaction dates will match the dates on your bank statement.',
            bankTransactions: 'Bank transactions',
            travelBillingDescription: 'Travel expenses will export as bank transactions to the Xero account specified below.',
            xeroBankAccount: 'Xero bank account',
            bankAccount: 'Bank account',
            xeroBankAccountDescription: 'Choose where expenses will post as bank transactions.',
            exportExpensesDescription: 'Reports will export as a purchase bill with the date and status selected below.',
            purchaseBillDate: 'Purchase bill date',
            exportInvoices: 'Export invoices as',
            salesInvoice: 'Sales invoice',
            exportInvoicesDescription: 'Sales invoices always display the date on which the invoice was sent.',
            advancedConfig: {
                autoSyncDescription: 'Expensify will automatically sync with Xero every day.',
                purchaseBillStatusTitle: 'Purchase bill status',
                reimbursedReportsDescription: 'Any time a report is paid using Expensify ACH, the corresponding bill payment will be created in the Xero account below.',
                xeroBillPaymentAccount: 'Xero bill payment account',
                xeroInvoiceCollectionAccount: 'Xero invoice collections account',
                xeroBillPaymentAccountDescription: "Choose where to pay bills from and we'll create the payment in Xero.",
                invoiceAccountSelectorDescription: "Choose where to receive invoice payments and we'll create the payment in Xero.",
                xeroFxExpenseAccount: 'Xero currency conversion fee account',
                fxExpenseAccountDescription:
                    "When your company covers the currency conversion cost on a payment made abroad, we'll post that cost to this account in Xero as a spend money transaction.",
            },
            exportDate: {
                label: 'Purchase bill date',
                description: 'Use this date when exporting reports to Xero.',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Export date',
                        description: 'Date the report was exported to Xero.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            invoiceStatus: {
                label: 'Purchase bill status',
                description: 'Use this status when exporting purchase bills to Xero.',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: 'Draft',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: 'Awaiting approval',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: 'Awaiting payment',
                },
            },
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add the account in Xero and sync the connection again',
            noVendorsFoundDescription: 'Please add vendors in Xero and sync the connection again',
            accountingMethods: {
                label: 'When to Export',
                description: 'Choose when to export the expenses:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
        },
        sageIntacct: {
            preferredExporter: 'Preferred exporter',
            taxSolution: 'Tax solution',
            notConfigured: 'Not configured',
            exportDate: {
                label: 'Export date',
                description: 'Use this date when exporting reports to Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Export date',
                        description: 'Date the report was exported to Sage Intacct.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            reimbursableExpenses: {
                description: 'Set how out-of-pocket expenses export to Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: 'Expense reports',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Vendor bills',
                },
            },
            nonReimbursableExpenses: {
                description: 'Set how company card purchases export to Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: 'Credit cards',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Vendor bills',
                },
            },
            travelBillingDescription: 'Travel expenses will export as credit card charges to the Sage Intacct account specified below.',
            creditCardAccount: 'Credit card account',
            defaultVendor: 'Default vendor',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable
                    ? `Set a default vendor that will apply to reimbursable expenses that don't have a matching vendor in Sage Intacct.`
                    : `Expenses that can't be matched to your Sage Intacct vendors will default to this vendor.`,
            exportDescription: 'Configure how Expensify data exports to Sage Intacct.',
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: `Please add the account in Sage Intacct and sync the connection again`,
            autoSync: 'Auto-sync',
            autoSyncDescription: 'Expensify will automatically sync with Sage Intacct every day.',
            inviteEmployees: 'Invite employees',
            inviteEmployeesDescription:
                'Import Sage Intacct employee records and invite employees to this workspace. Your approval workflow will default to manager approval and can be furthered configured on the Members page.',
            syncReimbursedReports: 'Sync reimbursed reports',
            syncReimbursedReportsDescription: 'Any time a report is paid using Expensify ACH, the corresponding bill payment will be created in the Sage Intacct account below.',
            paymentAccount: 'Sage Intacct payment account',
            fxExpenseAccount: 'Sage Intacct currency conversion fee account',
            fxExpenseAccountDescription:
                "When your company covers the currency conversion cost on a payment made abroad, we'll post that cost to this account in Sage Intacct as a journal entry.",
            accountingMethods: {
                label: 'When to Export',
                description: 'Choose when to export the expenses:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
        },
        certinia: {
            salesforceInstanceURL: 'Salesforce instance URL',
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: 'Company',
            autoSyncDescription: 'Expensify will automatically sync with Certinia every day.',
            syncReimbursedReportsDescription: 'With this option enabled, anytime a Payable Invoice is paid in FFA, the related Expensify report will be automatically marked as reimbursed.',
            taxNonBillable: 'Export tax as non-billable',
            taxNonBillableDescription: 'When exporting billable expenses coded with tax rates from Expensify, the tax portion will be marked as non-billable when exporting to Certinia PSA.',
            foreignCurrencyAmount: 'Export foreign currency amount',
            foreignCurrencyAmountDescription:
                "If you export reimbursable expenses as Expense Reports, then we will export each transaction's original foreign amount to Certinia - if it exists.",
            exportDescription: 'Configure how Expensify data exports to Certinia.',
            payableInvoices: 'Payable Invoices',
            exportStatus: {
                label: 'Payable invoice status',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: 'Complete',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: 'In Progress',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: 'Approved',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: 'Submitted',
                },
            },
            reportExportStatus: {
                label: 'Expense report status',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: 'Approved',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: 'Submitted',
                },
            },
            exportDate: {
                label: 'Payable invoice date',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: 'Date of last expense',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: 'Report submitted date',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: 'Export date',
                },
            },
            exportReimbursable: {
                label: 'Export reimbursable expenses as',
                helperText: 'Expenses marked as reimbursable will be exported as Payable Invoices made out to the employee.',
            },
            exportNonReimbursable: {
                label: 'Export non-reimbursable expenses as',
            },
            expenseReports: 'Expense Reports',
            exportReimbursableExpenseReports: {
                helperText: 'Expenses marked as reimbursable will be exported as Expense Reports made out to the employee.',
            },
            exportNonReimbursableExpenseReports: {
                helperText: 'Expenses marked as non-reimbursable will be exported as Expense Reports made out to the employee.',
            },
            noVendorsFoundDescription: 'Please sync the connection again after vendors are added in Certinia.',
            fxExpenseAccount: 'Currency conversion fee account',
            fxExpenseAccountDescription:
                "When your company covers the currency conversion cost on a payment made abroad, we'll add that cost to the Payable Invoice as a line coded to this account.",
            noExpenseAccountsFound: 'No accounts found',
            noExpenseAccountsFoundDescription: 'Please sync the connection again after General Ledger Accounts are added in Certinia.',
            noCompaniesFound: 'No companies found',
            noCompaniesFoundDescription: 'Please sync the connection again after companies are added in Certinia.',
            prerequisites: {
                title: 'Before you connect',
                installBundle: 'Install the Expensify bundle',
                installBundlePSAHeader: 'For PSA/SRP Connections:',
                installBundleDescription: 'Install the Expensify bundle in Salesforce by clicking this link:',
                installBundlePSALink: ({version}: {version: string}) => `Install PSA/SRP Expensify Bundle (Version ${version})`,
                installBundleFFAHeader: 'For FFA Connections:',
                installBundleFFALink: ({version}: {version: string}) => `Install FFA Expensify Bundle (Version ${version})`,
                installBundleConfirm: "I've installed the bundle",
                setupContacts: 'Set up user and contacts',
                setupContactsBullet1:
                    "Create both a User and a Contact for yourself if these don't already exist in Certinia making sure the email matches your primary email in Expensify.\n\n",
                setupContactsBullet2:
                    "Create contacts for each employee who will be submitting expense reports and for each report approver. Make sure each contact's email address corresponds with the email address on the employee's Expensify account.\n\n",
                setupContactsBullet3: 'Set permission controls for your user for each contact/resource.\n\n',
                setupContactsConfirm: "I've set up the user and contacts",
                oauth: 'Log in through Salesforce',
                oauthDescription: "To finish setup, you'll have to sign in through Salesforce and Certinia.\n\nUse the button below to continue.",
                connectButton: 'Connect to Certinia',
                connectSandboxButton: 'Connect to Certinia Sandbox',
            },
            import: {
                chartOfAccounts: 'Chart of accounts',
                chartOfAccountsDescription: 'The chart of accounts is imported into Expensify as categories.',
                dimensionMapping: ({n}: {n: number}) => `Dimension ${n}`,
                dimensions: {
                    dimension1: 'Dimension 1',
                    dimension2: 'Dimension 2',
                    dimension3: 'Dimension 3',
                    dimension4: 'Dimension 4',
                },
                doNotMap: 'Do not map',
                doNotMapSubtitle: 'Use employee resource on default',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: 'Do not map',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: 'Imported as tags',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: 'Imported as report fields',
                },
                expenseTypeGlaMappings: 'Expense type GLA mappings',
                expenseTypeGlaMappingsDescription: 'FinancialForce Expense Type GLA Mappings are imported into Expensify as categories.',
                tagsMappedTo: 'Tags should be mapped to',
                milestones: 'Milestones',
                milestonesDescription: 'When enabled, milestones associated with PSA projects are synced into Expensify.',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: 'Projects and Assignments',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: 'Projects',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: 'Assignments',
                },
            },
        },
        netsuite: {
            subsidiary: 'Subsidiary',
            subsidiarySelectDescription: "Choose the subsidiary in NetSuite that you'd like to import data from.",
            exportDescription: 'Configure how Expensify data exports to NetSuite.',
            exportInvoices: 'Export invoices to',
            journalEntriesTaxPostingAccount: 'Journal entries tax posting account',
            journalEntriesProvTaxPostingAccount: 'Journal entries provincial tax posting account',
            foreignCurrencyAmount: 'Export foreign currency amount',
            exportToNextOpenPeriod: 'Export to next open period',
            exportToNextOpenPeriodLockedSubtitle: 'To disable export to next open period, first disable split non-reimbursable exports by period.',
            splitExportsByPostingPeriod: 'Split exports by posting period',
            splitExportsByPostingPeriodSubtitle: 'Enable export to next open period to enable split non-reimbursable exports by period in NetSuite',
            nonReimbursableJournalPostingAccount: 'Non-reimbursable journal posting account',
            reimbursableJournalPostingAccount: 'Reimbursable journal posting account',
            journalPostingPreference: {
                label: 'Journal entries posting preference',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: 'Single entry for each expense',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: 'Single, itemized entry for each report',
                },
            },
            invoiceItem: {
                label: 'Invoice item',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: 'Create one for me',
                        description: 'We\'ll create an "Expensify invoice line item" for you upon export (if one doesn’t exist already).',
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: 'Select existing',
                        description: "We'll tie invoices from Expensify to the item selected below.",
                    },
                },
            },
            exportDate: {
                label: 'Export date',
                description: 'Use this date when exporting reports to NetSuite.',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: 'Export date',
                        description: 'Date the report was exported to NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            creditCardAccount: 'Credit card account',
            creditCardAccountHelperText: (isSet: boolean) =>
                isSet
                    ? "We'll use this account for cards that don't have their own export account."
                    : "Choose a default account. We'll use it for cards that don't have their own export account.",
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) =>
                isSet ? "We'll use this vendor for expenses that don't have a vendor." : "Choose a default vendor. We'll use it for expenses that don't have a vendor.",
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: 'Credit card charges',
                        nonReimbursableDescription: 'Company card expenses will export as individual credit card charges in NetSuite, dated with each purchase.',
                        legacyTaxHelper: "Credit card charges don't support NetSuite legacy tax. If you use legacy tax, choose another export type.",
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: 'Expense reports',
                        reimbursableDescription: 'Out-of-pocket expenses will export as expense reports to NetSuite.',
                        nonReimbursableDescription: 'Company card expenses will export as expense reports to NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: 'Vendor bills',
                        reimbursableDescription: Str.dedent(`
                            Out-of-pocket expenses will export as bills payable to the NetSuite vendor specified below.

                            If you'd like to set a specific vendor for each card, go to *Settings > Domains > Company Cards*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Company card expenses will export as bills payable to the NetSuite vendor specified below.

                            If you'd like to set a specific vendor for each card, go to *Settings > Domains > Company Cards*.
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: 'Journal entries',
                        reimbursableDescription: Str.dedent(`
                            Out-of-pocket expenses will export as journal entries to the NetSuite account specified below.

                            If you'd like to set a specific vendor for each card, go to *Settings > Domains > Company Cards*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Company card expenses will export as journal entries to the NetSuite account specified below.

                            If you'd like to set a specific vendor for each card, go to *Settings > Domains > Company Cards*.
                        `),
                        travelDescription: 'Travel expenses will export as journal entries to the NetSuite account specified below.',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    "If you switch the company card export setting to expense reports, NetSuite vendors and posting accounts for individual cards will be disabled.\n\nDon't worry, we’ll still save your previous selections in case you want to switch back later.",
            },
            advancedConfig: {
                autoSyncDescription: 'Expensify will automatically sync with NetSuite every day.',
                reimbursedReportsDescription: 'Any time a report is paid using Expensify ACH, the corresponding bill payment will be created in the NetSuite account below.',
                reimbursementsAccount: 'Reimbursements account',
                reimbursementsAccountDescription: "Choose the bank account you'll use for reimbursements, and we'll create the associated payment in NetSuite.",
                collectionsAccount: 'Collections account',
                collectionsAccountDescription: 'Once an invoice is marked as paid in Expensify and exported to NetSuite, it’ll appear against the account below.',
                approvalAccount: 'A/P approval account',
                approvalAccountDescription:
                    'Choose the account that transactions will be approved against in NetSuite. If you’re syncing reimbursed reports, this is also the account that bill payments will be created against.',
                defaultApprovalAccount: 'NetSuite default',
                fxExpenseAccount: 'Currency conversion fee account',
                fxExpenseAccountDescription:
                    "When your company covers the currency conversion cost on a reimbursement paid abroad, we'll post that cost to the NetSuite account below as a journal entry.",
                inviteEmployees: 'Invite employees and set approvals',
                inviteEmployeesDescription:
                    'Import NetSuite employee records and invite employees to this workspace. Your approval workflow will default to manager approval and can be further configured on the *Members* page.',
                inviteEmployeesWithApproversDescription:
                    'Import NetSuite employee records and invite employees to this workspace. NetSuite sets their approvers, so your approval workflows are managed in NetSuite.',
                autoCreateEntities: 'Auto-create employees/vendors',
                autoCreateEntitiesDescription: "Automatically create employees' vendor records in NetSuite if they don't exist already.",
                enableCategories: 'Enable newly imported categories',
                customFormID: 'Custom form ID',
                customFormIDDescription:
                    'By default, Expensify will create entries using the preferred transaction form set in NetSuite. Alternatively, you can designate a specific transaction form to be used.',
                customFormIDReimbursable: 'Out-of-pocket expense',
                customFormIDNonReimbursable: 'Company card expense',
                exportReportsTo: {
                    label: 'Expense report approval level',
                    description: 'Once an expense report is approved in Expensify and exported to NetSuite, you can set an additional level of approval in NetSuite prior to posting.',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'NetSuite default preference',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: 'Only supervisor approved',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: 'Only accounting approved',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: 'Supervisor and accounting approved',
                    },
                },
                accountingMethods: {
                    label: 'When to Export',
                    description: 'Choose when to export the expenses:',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                    },
                },
                exportVendorBillsTo: {
                    label: 'Vendor bill approval level',
                    description: 'Once a vendor bill is approved in Expensify and exported to NetSuite, you can set an additional level of approval in NetSuite prior to posting.',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'NetSuite default preference',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: 'Pending approval',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: 'Approved for posting',
                    },
                },
                exportJournalsTo: {
                    label: 'Journal entry approval level',
                    description: 'Once a journal entry is approved in Expensify and exported to NetSuite, you can set an additional level of approval in NetSuite prior to posting.',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'NetSuite default preference',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: 'Pending approval',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: 'Approved for posting',
                    },
                },
                error: {
                    customFormID: 'Please enter a valid numeric custom form ID',
                },
            },
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add the account in NetSuite and sync the connection again',
            noVendorsFoundDescription: 'Please add vendors in NetSuite and sync the connection again',
            exportGuestReportsTo: 'Export Guest role reports to',
            matchEmail: 'Match email',
            inactiveGuestEntity: 'Inactive record',
            inactiveGuestEmployeeDescription: 'This employee is no longer active in NetSuite. Select another employee or switch to Match email.',
            inactiveGuestVendorDescription: 'This vendor is no longer active in NetSuite. Select another vendor or switch to Match email.',
            noEmployeesFound: 'No employees found',
            noEmployeesFoundDescription: 'Please add employees in NetSuite and sync the connection again',
            noItemsFound: 'No invoice items found',
            noItemsFoundDescription: 'Please add invoice items in NetSuite and sync the connection again',
            noSubsidiariesFound: 'No subsidiaries found',
            noSubsidiariesFoundDescription: 'Please add a subsidiary in NetSuite and sync the connection again',
            tokenInput: {
                title: 'NetSuite setup',
                tokenAuthenticationPrompt: {
                    beforeLink: 'Or connect with',
                    link: 'token-based authentication',
                    afterLink: '(SOAP) instead.',
                },
                formSteps: {
                    installBundle: {
                        title: 'Install the Expensify bundle',
                        description: 'In NetSuite, go to *Customization > SuiteBundler > Search & Install Bundles* > search for "Expensify" > install the bundle.',
                    },
                    enableTokenAuthentication: {
                        title: 'Enable token-based authentication',
                        description: 'In NetSuite, go to *Setup > Company > Enable Features > SuiteCloud* > enable *token-based authentication*.',
                    },
                    enableSoapServices: {
                        title: 'Enable SOAP web services',
                        description: 'In NetSuite, go to *Setup > Company > Enable Features > SuiteCloud* > enable *SOAP Web Services*.',
                    },
                    enableOAuth: {
                        title: 'Enable OAuth 2.0',
                        description: 'In NetSuite, go to *Setup > Company > Enable Features > SuiteCloud* > under *Manage Authentication*, enable *OAuth 2.0*.',
                    },
                    enableRestWebServices: {
                        title: 'Enable REST web services',
                        description: 'In NetSuite, go to *Setup > Company > Enable Features > SuiteCloud* > under *SuiteTalk (Web Services)*, enable *REST Web Services*.',
                    },
                    createAccessToken: {
                        title: 'Create an access token',
                        description:
                            'In NetSuite, go to *Setup > Users/Roles > Access Tokens* > create an access token for the "Expensify" app and either the "Expensify Integration" or "Administrator" role.\n\n*Important:* Make sure you save the *Token ID* and *Token Secret* from this step. You\'ll need it for the next step.',
                    },
                    enterCredentials: {
                        title: 'Enter your NetSuite credentials',
                        formInputs: {
                            netSuiteAccountID: 'NetSuite Account ID',
                            netSuiteTokenID: 'Token ID',
                            netSuiteTokenSecret: 'Token Secret',
                        },
                        netSuiteAccountIDDescription: 'In NetSuite, go to *Setup > Integration > SOAP Web Services Preferences*.',
                    },
                },
            },
            import: {
                expenseCategories: 'Expense categories',
                expenseCategoriesDescription: 'Your NetSuite expense categories will import into Expensify as categories.',
                crossSubsidiaryCustomers: 'Cross-subsidiary customers/projects',
                importFields: {
                    departments: {
                        title: 'Departments',
                        subtitle: 'Choose how to handle the NetSuite *departments* in Expensify.',
                    },
                    classes: {
                        title: 'Classes',
                        subtitle: 'Choose how to handle *classes* in Expensify.',
                    },
                    locations: {
                        title: 'Locations',
                        subtitle: 'Choose how to handle *locations* in Expensify.',
                    },
                },
                customersOrJobs: {
                    title: 'Customers/projects',
                    subtitle: 'Choose how to handle NetSuite *customers* and *projects* in Expensify.',
                    importCustomers: 'Import customers',
                    importJobs: 'Import projects',
                    customers: 'customers',
                    jobs: 'projects',
                    label: (importFields: string[], importType: string) => `${importFields.join(' and ')}, ${importType}`,
                },
                importTaxDescription: 'Import tax groups from NetSuite.',
                importCustomFields: {
                    chooseOptionBelow: 'Choose an option below:',
                    label: (importedTypes: string[]) => `Imported as ${importedTypes.join(' and ')}`,
                    requiredFieldError: (fieldName: string) => `Please enter the ${fieldName}`,
                    customSegments: {
                        title: 'Custom segments/records',
                        addText: 'Add custom segment/record',
                        recordTitle: 'Custom segment/record',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: 'View detailed instructions',
                        helpText: ' on configuring custom segments/records.',
                        emptyTitle: 'Add a custom segment or custom record',
                        fields: {
                            segmentName: 'Name',
                            internalID: 'Internal ID',
                            scriptID: 'Script ID',
                            customRecordScriptID: 'Transaction column ID',
                            mapping: 'Displayed as',
                        },
                        removeTitle: 'Remove custom segment/record',
                        removePrompt: 'Are you sure you want to remove this custom segment/record?',
                        addForm: {
                            customSegmentName: 'custom segment name',
                            customRecordName: 'custom record name',
                            segmentTitle: 'Custom segment',
                            customSegmentAddTitle: 'Add custom segment',
                            customRecordAddTitle: 'Add custom record',
                            recordTitle: 'Custom record',
                            segmentRecordType: 'Do you want to add a custom segment or a custom record?',
                            customSegmentNameTitle: "What's the custom segment name?",
                            customRecordNameTitle: "What's the custom record name?",
                            customSegmentNameFooter: `You can find custom segment names in NetSuite under *Customizations > Links, Records & Fields > Custom Segments* page.\n\n_For more detailed instructions, [visit our help site](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customRecordNameFooter: `You can find custom record names in NetSuite by entering the "Transaction Column Field" in global search.\n\n_For more detailed instructions, [visit our help site](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentInternalIDTitle: "What's the internal ID?",
                            customSegmentInternalIDFooter: `First, make sure you've enabled internal IDs in NetSuite under *Home > Set Preferences > Show Internal ID.*\n\nYou can find custom segment internal IDs in NetSuite under:\n\n1. *Customization > Lists, Records, & Fields > Custom Segments*.\n2. Click into a custom segment.\n3. Click the hyperlink next to *Custom Record Type*.\n4. Find the internal ID in the table at the bottom.\n\n_For more detailed instructions, [visit our help site](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordInternalIDFooter: `You can find custom record internal IDs in NetSuite by following these steps:\n\n1. Enter "Transaction Line Fields" in global search.\n2. Click into a custom record.\n3. Find the internal ID on the left-hand side.\n\n_For more detailed instructions, [visit our help site](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentScriptIDTitle: "What's the script ID?",
                            customSegmentScriptIDFooter: `You can find custom segment script IDs in NetSuite under: \n\n1. *Customization > Lists, Records, & Fields > Custom Segments*.\n2. Click into a custom segment.\n3. Click the *Application and Sourcing* tab near the bottom, then:\n    a. If you want to display the custom segment as a *tag* (at the line-item level) in Expensify, click the *Transaction Columns* sub-tab and use the *Field ID*.\n    b. If you want to display the custom segment as a *report field* (at the report level) in Expensify, click the *Transactions* sub-tab and use the *Field ID*.\n\n_For more detailed instructions, [visit our help site](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordScriptIDTitle: "What's the transaction column ID?",
                            customRecordScriptIDFooter: `You can find custom record script IDs in NetSuite under:\n\n1. Enter "Transaction Line Fields" in global search.\n2. Click into a custom record.\n3. Find the script ID on the left-hand side.\n\n_For more detailed instructions, [visit our help site](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentMappingTitle: 'How should this custom segment be displayed in Expensify?',
                            customRecordMappingTitle: 'How should this custom record be displayed in Expensify?',
                        },
                        errors: {
                            uniqueFieldError: (fieldName: string) => `A custom segment/record with this ${fieldName?.toLowerCase()} already exists`,
                        },
                    },
                    customLists: {
                        title: 'Custom lists',
                        addText: 'Add custom list',
                        recordTitle: 'Custom list',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: 'View detailed instructions',
                        helpText: ' on configuring custom lists.',
                        emptyTitle: 'Add a custom list',
                        fields: {
                            listName: 'Name',
                            internalID: 'Internal ID',
                            transactionFieldID: 'Transaction field ID',
                            mapping: 'Displayed as',
                        },
                        removeTitle: 'Remove custom list',
                        removePrompt: 'Are you sure you want to remove this custom list?',
                        addForm: {
                            listNameTitle: 'Choose a custom list',
                            transactionFieldIDTitle: "What's the transaction field ID?",
                            transactionFieldIDFooter: `You can find transaction field IDs in NetSuite by following these steps:\n\n1. Enter "Transaction Line Fields" in global search.\n2. Click into a custom list.\n3. Find the transaction field ID on the left-hand side.\n\n_For more detailed instructions, [visit our help site](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            mappingTitle: 'How should this custom list be displayed in Expensify?',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `A custom list with this transaction field ID already exists`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'NetSuite employee default',
                        description: 'Not imported into Expensify, applied on export',
                        footerContent: (importField: string) =>
                            `If you use ${importField} in NetSuite, we'll apply the default set on the employee record upon export to Expense Report or Journal Entry.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: 'Tags',
                        description: 'Line-item level',
                        footerContent: (importField: string) => `${startCase(importField)} will be selectable for each individual expense on an employee's report.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: 'Report fields',
                        description: 'Report level',
                        footerContent: (importField: string) => `${startCase(importField)} selection will apply to all expense on an employee's report.`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Sage Intacct setup',
            prerequisitesTitle: 'Before you connect...',
            downloadExpensifyPackage: 'Download the Expensify package for Sage Intacct',
            followSteps: 'Follow the steps in our How-to: Connect to Sage Intacct instructions',
            enterCredentials: 'Enter your Sage Intacct credentials',
            entity: 'Entity',
            employeeDefault: 'Sage Intacct employee default',
            employeeDefaultDescription: "The employee's default department will be applied to their expenses in Sage Intacct if one exists.",
            displayedAsTagDescription: "Department will be selectable for each individual expense on an employee's report.",
            displayedAsReportFieldDescription: "Department selection will apply to all expenses on an employee's report.",
            toggleImportTitle: (mappingTitle: string) => `Choose how to handle Sage Intacct <strong>${mappingTitle}</strong> in Expensify.`,
            expenseTypes: 'Expense types',
            expenseTypesDescription: 'Your Sage Intacct expense types will import into Expensify as categories.',
            accountTypesDescription: 'Your Sage Intacct chart of accounts will import into Expensify as categories.',
            importTaxDescription: 'Import purchase tax rate from Sage Intacct.',
            userDefinedDimensions: 'User-defined dimensions',
            addUserDefinedDimension: 'Add user-defined dimension',
            integrationName: 'Integration name',
            dimensionExists: 'A dimension with this name already exists.',
            removeDimension: 'Remove user-defined dimension',
            removeDimensionPrompt: 'Are you sure you want to remove this user-defined dimension?',
            userDefinedDimension: 'User-defined dimension',
            addAUserDefinedDimension: 'Add a user-defined dimension',
            detailedInstructionsLink: 'View detailed instructions',
            detailedInstructionsRestOfSentence: ' on adding user-defined dimensions.',
            userDimensionsAdded: () => ({
                one: '1 UDD added',
                other: (count: number) => `${count} UDDs added`,
            }),
            mappingTitle: (mappingName: SageIntacctMappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return 'departments';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return 'classes';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return 'locations';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return 'customers';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return 'projects (jobs)';
                    default:
                        return 'mappings';
                }
            },
        },
        rillet: {
            rilletSetup: 'Rillet setup',
            enterCredentials: 'Enter your Rillet API key',
            howToFindAPIKey:
                '<strong>Finding your API key.</strong><ol><li>Log in to Rillet</li><li>Navigate to [organization name] -> Organization settings -> API access</li><li>Create API key</li><li>Paste the API key below</li></ol>',
            entity: 'Entity',
            entitySelectDescription: "Choose the entity in Rillet that you'd like to import data from.",
            noEntitiesFound: 'No entities found',
            noEntitiesFoundDescription: 'Please add an entity in Rillet and sync the connection again',
            noVendorsFoundDescription: 'Please add vendors in Rillet and sync the connection again',
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add accounts in Rillet and sync the connection again',
            noBankAccountsFound: 'No bank accounts found',
            noBankAccountsFoundDescription: 'Please add bank accounts in Rillet and sync the connection again',
            accountTypesDescription: 'Your Rillet accounts will import as categories.',
            enableNewAccountsTitle: 'Enable newly imported accounts',
            enableNewAccountsDescription: 'New Rillet accounts will be available as categories.',
            dimensionsImport: 'All Rillet dimensions import as tags',
            importDescription: 'Choose which coding configurations to import from Rillet.',
            exportDescription: 'Configure how Expensify data exports to Rillet.',
            exportReimbursable: {
                label: 'Export reimbursable expenses as',
                description: "We'll create an itemized vendor bill or reimbursement for each Expensify report. If the period is closed, we'll post to the next open period.",
                values: {
                    VENDOR_BILL: {
                        label: 'Itemized vendor bills',
                    },
                    REIMBURSEMENT: {
                        label: 'Itemized reimbursements',
                    },
                },
            },
            reimbursementAccount: {
                label: 'Reimbursement account',
                description: 'Choose where to export reimbursable expenses.',
                accountRequiredError: 'Please select a Rillet reimbursement account.',
            },
            exportDate: {
                label: 'GL impact date',
                description: 'Use this date when exporting reports to Rillet.',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Export date',
                        description: 'Date the report was exported to Rillet.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Export company card expenses as',
                values: {
                    [CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {
                        label: 'Credit cards',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Default company card vendor',
                description: "Choose a default Rillet vendor for expenses that don't match automatically.",
            },
            companyCardAccount: {
                label: 'Company card account',
                description: 'Choose where to export company card transactions.',
            },
            exportToMultipleAccounts: 'Configure exporting to multiple accounts',
            cardProgramAccount: {
                label: 'Card program account',
                description: 'Override the workspace account for these card programs.',
                descriptionLevel2: 'Override the workspace account for this card program.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'All programs use default account';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} program with custom account`;
                    }
                    return `${customAccountsCount} programs with custom accounts`;
                },
            },
            cardAccount: {
                label: 'Per-card account',
                description: 'Override the program account for individual cards.',
                descriptionLevel2: 'Override the program account for these cards.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'All cards use program accounts';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} card with custom account`;
                    }
                    return `${customAccountsCount} cards with custom accounts`;
                },
            },
            autoSyncDescription: 'Sync Rillet and Expensify automatically, every day. Reports sync in realtime.',
            accountingMethods: {
                label: 'Export method',
                description: 'Choose when to export expenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
            autoCreateVendor: 'Auto-create vendors',
            autoCreateVendorDescription: "Automatically create employees' vendor records in Rillet if they don't exist already.",
            syncReimbursedReports: 'Sync reimbursed reports',
            syncReimbursedReportsDescription: 'When a report is paid via ACH or marked as paid, a payment will be generated in this account.',
            achPaymentAccount: {
                label: 'ACH payment account',
                description: "Choose where to pay reports from and we'll create the payment in Rillet.",
            },
            fxExpenseAccount: {
                label: 'Rillet currency conversion fee account',
                description: "When your company covers the currency conversion cost on a payment made abroad, we'll post that cost to this account in Rillet as a journal entry.",
            },
            syncExpensifyCardSettlements: 'Sync Expensify Card settlements',
            settlementAccount: {
                label: 'Expensify Card settlement account',
                description: "Choose your settlement account and we'll create the payment in Rillet.",
            },
            settlementStream: {
                sync: (currency: string) => `Sync ${currency} Expensify Card settlements`,
                description: (currency: string) => `We'll create each ${currency} settlement as a bank transaction in the account below.`,
                selectAccountFirst: 'Select a bank account to turn this on.',
                selectActiveAccount: (currency: string) => `Select an active ${currency} bank account to turn this on.`,
                bankAccount: {
                    label: (currency: string) => `${currency} settlement account`,
                    description: (currency: string) => `Choose the ${currency} bank account your Expensify Card settlements are paid from.`,
                },
            },
            syncTravelBillingSettlements: 'Sync Consolidated Travel Billing settlements',
            travelBillingSettlementAccount: {
                label: 'Consolidated Travel Billing settlement account',
                description: "Choose your settlement account and we'll create the payment in Rillet.",
            },
        },
        dualEntry: {
            dualEntrySetup: 'DualEntry setup',
            enterCredentials: 'Enter your DualEntry API key',
            howToFindAPIKey:
                '<strong>Finding your API key.</strong><ol><li>Log in to DualEntry</li><li>Navigate to [organization name] -> Settings -> Developer access -> API keys</li><li>Create API key</li><li>Paste the API key below</li></ol>',
            company: 'Company',
            companySelectDescription: "Choose the company in DualEntry that you'd like to import data from.",
            noCompaniesFound: 'No companies found',
            noCompaniesFoundDescription: 'Please add a company in DualEntry and sync the connection again',
            noVendorsFoundDescription: 'Please add vendors in DualEntry and sync the connection again',
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add accounts in DualEntry and sync the connection again',
            accountTypesDescription: 'Your DualEntry accounts will import as categories.',
            enableNewAccountsTitle: 'Enable newly imported accounts',
            enableNewAccountsDescription: 'New DualEntry accounts will be available as categories.',
            classificationsImport: 'All DualEntry classifications import as tags',
            importDescription: 'Choose which coding configurations to import from DualEntry.',
            exportDescription: 'Configure how Expensify data exports to DualEntry.',
            exportReimbursable: {
                label: 'Export reimbursable expenses as',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: 'Vendor bills',
                    },
                },
            },
            exportDate: {
                label: 'Vendor bill date',
                description: 'Use this date when exporting reports to DualEntry.',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Export date',
                        description: 'Date the report was exported to DualEntry.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Export company card expenses as',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: 'Direct expenses',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Default vendor for all company cards',
                description: "Choose a default DualEntry vendor for expenses that don't match automatically.",
            },
            companyCardAccount: {
                label: 'Company card account',
                description: 'Choose where to export company card transactions.',
            },
            exportToMultipleAccounts: 'Configure exporting to multiple accounts',
            cardProgramAccount: {
                label: 'Card program account',
                description: 'Override the workspace account for these card programs.',
                descriptionLevel2: 'Override the workspace account for this card program.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'All programs use default account';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} program with custom account`;
                    }
                    return `${customAccountsCount} programs with custom accounts`;
                },
            },
            cardAccount: {
                label: 'Per-card account',
                description: 'Override the program account for individual cards.',
                descriptionLevel2: 'Override the program account for these cards.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'All cards use program accounts';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} card with custom account`;
                    }
                    return `${customAccountsCount} cards with custom accounts`;
                },
            },
            autoSyncDescription: 'Sync DualEntry and Expensify automatically, every day. Reports sync in realtime.',
            accountingMethods: {
                label: 'Export method',
                description: 'Choose when to export expenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
            autoCreateVendor: 'Auto-create vendors',
            autoCreateVendorDescription: "Automatically create employees' vendor records in DualEntry if they don't exist already.",
            syncReimbursedReports: 'Sync reimbursed reports',
            syncReimbursedReportsDescription: 'When a report is paid via ACH or marked as paid, a bill payment will be generated in this account.',
            billPaymentAccount: {
                label: 'Bill payment account',
                description: "Choose where to pay bills from and we'll create the payment in DualEntry.",
            },
            fxExpenseAccount: {
                label: 'DualEntry currency conversion fee account',
                description: "When your company covers the currency conversion cost on a payment made abroad, we'll post that cost to this account in DualEntry as a journal entry.",
            },
            syncExpensifyCardSettlements: 'Sync Expensify Card settlements',
            settlementAccount: {
                label: 'Expensify Card settlement account',
                description: "Choose your settlement account and we'll create the payment in DualEntry.",
            },
            settlementStream: {
                sync: (currency: string) => `Sync ${currency} Expensify Card settlements`,
                description: (currency: string) => `We'll create each ${currency} settlement in DualEntry as a transfer between the two accounts below.`,
                selectAccountsFirst: 'Select both accounts to turn this on.',
                bankAccount: {
                    label: (currency: string) => `${currency} settlement account`,
                    description: (currency: string) => `Choose the ${currency} bank account your Expensify Card settlements are paid from.`,
                },
                cardAccount: {
                    label: (currency: string) => `${currency} Expensify Card account`,
                    description: (currency: string) => `Choose the ${currency} account that tracks your Expensify Card balance in DualEntry.`,
                },
            },
            syncTravelBillingSettlements: 'Sync Consolidated Travel Billing settlements',
            travelBillingSettlementAccount: {
                label: 'Consolidated Travel Billing settlement account',
                description: "Choose your settlement account and we'll create the payment in DualEntry.",
            },
            travelBillingPayableAccount: {
                label: 'Consolidated Travel Billing payable account',
            },
        },
        campfire: {
            campfireSetup: 'Campfire setup',
            enterCredentials: 'Enter your Campfire API key',
            howToFindAPIKey:
                '<strong>Finding your API key.</strong><ol><li>Log in to Campfire</li><li>Navigate to Settings -> API Keys</li><li>Create API key</li><li>Paste the API key below</li></ol>',
            entity: 'Entity',
            entitySelectDescription: "Choose the entity in Campfire that you'd like to import data from.",
            noEntitiesFound: 'No entities found',
            noEntitiesFoundDescription: 'Please add an entity in Campfire and sync the connection again',
            noVendorsFoundDescription: 'Please add vendors in Campfire and sync the connection again',
            importDescription: 'Choose which coding configurations to import from Campfire.',
            accountTypesDescription: 'Your Campfire accounts will import as categories.',
            enableNewAccountsTitle: 'Enable newly imported accounts',
            enableNewAccountsDescription: 'New Campfire accounts will be available as categories.',
            dimensionsImport: 'All Campfire dimensions import as tags',
            exportDescription: 'Configure how Expensify data exports to Campfire.',
            exportReimbursable: {
                label: 'Export reimbursable expenses as',
                values: {
                    VENDOR_BILL: {
                        label: 'Vendor bills',
                    },
                },
            },
            exportDate: {
                label: 'Vendor bill date',
                description: 'Use this date when exporting reports to Campfire.',
                values: {
                    LAST_EXPENSE: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    REPORT_EXPORTED: {
                        label: 'Export date',
                        description: 'Date the report was exported to Campfire.',
                    },
                    REPORT_SUBMITTED: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Export company card expenses as',
                values: {
                    JOURNAL_ENTRY: {
                        label: 'Journal entries',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Default vendor for all company cards',
                description: "Choose a default Campfire vendor for expenses that don't match automatically.",
            },
            companyCardAccount: {
                label: 'Company card account',
                description: 'Choose where to export company card transactions.',
            },
            exportToMultipleAccounts: 'Configure exporting to multiple accounts',
            cardProgramAccount: {
                label: 'Card program account',
                description: 'Override the workspace account for these card programs.',
                descriptionLevel2: 'Override the workspace account for this card program.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'All programs use default account';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} program with custom account`;
                    }
                    return `${customAccountsCount} programs with custom accounts`;
                },
            },
            cardAccount: {
                label: 'Per-card account',
                description: 'Override the program account for individual cards.',
                descriptionLevel2: 'Override the program account for these cards.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'All cards use program accounts';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} card with custom account`;
                    }
                    return `${customAccountsCount} cards with custom accounts`;
                },
            },
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add accounts in Campfire and sync the connection again',
            autoSyncDescription: 'Sync Campfire and Expensify automatically, every day. Reports sync in realtime.',
            accountingMethods: {
                label: 'Export method',
                description: 'Choose when to export expenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
            autoCreateVendor: 'Auto-create vendors',
            autoCreateVendorDescription: "Automatically create employees' vendor records in Campfire if they don't exist already.",
            syncReimbursedReports: 'Sync reimbursed reports',
            syncReimbursedReportsDescription: 'When a report is paid via ACH, a bill payment will be generated in this account.',
            billPaymentAccount: {
                label: 'Bill payment account',
                description: 'Choose the clearing account Campfire credits when Expensify marks a bill paid.',
            },
            syncExpensifyCardSettlements: 'Sync Expensify Card settlements',
            settlementAccount: {
                label: 'Expensify Card settlement account',
                description: "Choose your settlement account and we'll create the payment in Campfire.",
            },
            settlementStream: {
                sync: (currency: string) => `Sync ${currency} Expensify Card settlements`,
                description: (currency: string) => `We'll create each ${currency} settlement in Campfire as a journal entry between the two accounts below.`,
                selectAccountsFirst: 'Select both accounts to turn this on.',
                bankAccount: {
                    label: (currency: string) => `${currency} settlement account`,
                    description: (currency: string) => `Choose the ${currency} bank account your Expensify Card settlements are paid from.`,
                },
                cardAccount: {
                    label: (currency: string) => `${currency} Expensify Card account`,
                    description: (currency: string) => `Choose the ${currency} account that tracks your Expensify Card balance in Campfire.`,
                },
            },
            syncTravelBillingSettlements: 'Sync Consolidated Travel Billing settlements',
            travelBillingSettlementAccount: {
                label: 'Consolidated Travel Billing settlement account',
                description: "Choose your settlement account and we'll create the payment in Campfire.",
            },
            travelBillingPayableAccount: {
                label: 'Consolidated Travel Billing payable account',
            },
        },
        digits: {
            entity: 'Entity',
            updateCurrencyTitle: 'Update workspace currency?',
            updateCurrencyPrompt: 'Digits is currently only available for US-based companies that operate in USD.',
            importDescription: 'Choose which Digits configurations to import.',
            accountTypesDescription: 'Your Digits accounts will import as categories.',
            enableNewAccountsTitle: 'Enable newly imported accounts',
            enableNewAccountsDescription: 'New Digits accounts will be available as categories.',
            dimensionsImport: 'All Digits dimensions import as tags.',
            departments: 'Departments',
            exportDescription: 'Configure how Expensify data exports to Digits.',
            exportReimbursable: {
                label: 'Export reimbursable expenses as',
                values: {
                    VENDOR_BILL: {
                        label: 'Vendor bills',
                    },
                },
            },
            exportDate: {
                label: 'Vendor bill date',
                description: 'Use this date when exporting reports to Digits.',
                values: {
                    LAST_EXPENSE: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    REPORT_EXPORTED: {
                        label: 'Export date',
                        description: 'Date the report was exported to Digits.',
                    },
                    REPORT_SUBMITTED: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Export company card expenses as',
                values: {
                    TRANSACTION: {
                        label: 'Transactions',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Default vendor for all company cards',
                description: "Choose a default Digits vendor for expenses that don't match automatically.",
            },
            companyCardAccount: {
                label: 'Company card account',
                description: 'Choose where to export company card transactions.',
            },
            exportToMultipleAccounts: 'Configure exporting to multiple accounts',
            cardProgramAccount: {
                label: 'Card program account',
                description: 'Override the workspace account for these card programs.',
                descriptionLevel2: 'Override the workspace account for this card program.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'All programs use default account';
                    }
                    return {
                        one: `${count} program with custom account`,
                        other: `${count} programs with custom accounts`,
                    };
                },
            },
            cardAccount: {
                label: 'Per-card account',
                description: 'Override the program account for individual cards.',
                descriptionLevel2: 'Override the program account for these cards.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'All cards use program accounts';
                    }
                    return {
                        one: `${count} card with custom account`,
                        other: `${count} cards with custom accounts`,
                    };
                },
            },
            noVendorsFound: 'No vendors found',
            noVendorsFoundDescription: 'Please add vendors in Digits and sync the connection again',
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add bank or credit card accounts in Digits and sync the connection again',
            noBankAccountsFoundDescription: 'Please add bank accounts in Digits and sync the connection again',
            noPayableAccountsFoundDescription: 'Please add credit card or current liability accounts in Digits and sync the connection again',
            autoSyncDescription: 'Sync Digits and Expensify automatically, every day. Reports sync in realtime.',
            accountingMethods: {
                label: 'Export method',
                description: 'Choose when to export expenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
            syncReimbursedReports: 'Sync reimbursed reports',
            syncReimbursedReportsDescription: 'When a report is paid via ACH or marked as paid, a bill payment will be generated in this account.',
            billPaymentAccount: {
                label: 'Bill payment account',
                description: "Choose where to pay bills from and we'll create the payment in Digits.",
            },
            syncExpensifyCardSettlements: 'Sync Expensify Card settlements',
            settlementAccount: {
                label: 'Expensify Card settlement account',
                description: "Choose your settlement account and we'll create the payment in Digits.",
            },
            syncTravelBillingSettlements: 'Sync Consolidated Travel Billing settlements',
            travelBillingSettlementAccount: {
                label: 'Consolidated Travel Billing settlement account',
                description: "Choose your settlement account and we'll create the payment in Digits.",
            },
            travelBillingPayableAccount: {
                label: 'Consolidated Travel Billing payable account',
            },
            missingSettlementAccount: (accountName: string) => `Settlements won't sync until you choose the ${accountName}.`,
        },
        odoo: {
            odooSetup: 'Odoo setup',
            enterCredentials: 'Enter your Odoo URL and API key',
            howToFindAPIKey:
                '<strong>Finding your API key.</strong><ol><li>Log in to Odoo</li><li>Navigate to My Profile -> Account Security</li><li>Click New API Key</li><li>Confirm your password, give your key a descriptive name, and set Duration to Persistent Key. If Odoo asks for a scope, pick RPC</li><li>Copy the API key from Odoo and paste it below</li></ol>',
            persistentKeyNote: 'Only Odoo administrators can pick Persistent Key. Other users can pick at most 3 months, so their key expires and they need to reconnect with a new one.',
            odooURL: 'Odoo URL',
            odooURLHint: 'For example, https://acme.odoo.com',
            invalidURL: 'Please enter a valid Odoo URL, like https://acme.odoo.com',
            company: 'Company',
            companySelectDescription: "Choose the company in Odoo that you'd like to import data from.",
            noCompaniesFound: 'No companies found',
            noCompaniesFoundDescription: 'Please add a company in Odoo and sync the connection again',
            importDescription: 'Choose which coding configurations to import from Odoo.',
            accountTypesDescription: 'Your Odoo expense, current asset and fixed asset accounts will import as categories.',
            enableNewAccountsTitle: 'Enable newly imported accounts',
            enableNewAccountsDescription: 'New Odoo accounts will be available as categories.',
            analyticPlansImport: 'Odoo analytic plans you turn on import as tags',
            exportDescription: 'Configure how Expensify data exports to Odoo.',
            exportReimbursable: {
                label: 'Export reimbursable expenses as',
                values: {
                    VENDOR_BILL: {
                        label: 'Vendor bills',
                    },
                },
            },
            exportDate: {
                label: 'Vendor bill date',
                description: 'Use this date when exporting reports to Odoo.',
                values: {
                    LAST_EXPENSE: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    REPORT_EXPORTED: {
                        label: 'Export date',
                        description: 'Date the report was exported to Odoo.',
                    },
                    REPORT_SUBMITTED: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Export company card expenses as',
                values: {
                    JOURNAL_ENTRY: {
                        label: 'Journal entries',
                    },
                },
            },
            companyCardAccount: {
                label: 'Company card account',
                description: 'Choose where to export company card transactions.',
            },
            noVendorsFoundDescription: 'Please add vendors in Odoo and sync the connection again',
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add accounts in Odoo and sync the connection again',
            defaultCompanyCardVendor: {
                label: 'Default company card vendor',
            },
            noJournalsFound: 'No bank journals found',
            noJournalsFoundDescription: 'Please add a bank journal in Odoo and sync the connection again',
            autoSyncDescription: 'Sync Odoo and Expensify automatically, every day. Reports sync in realtime.',
            accountingMethods: {
                label: 'Export method',
                description: 'Choose when to export expenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
            syncReimbursedReports: 'Sync reimbursed reports',
            syncReimbursedReportsDescription: 'When a report is paid via ACH, a bill payment will be registered in this journal.',
            billPaymentJournal: {label: 'Bill payment journal', description: 'Choose the bank journal Odoo registers bill payments in when Expensify pays a report.'},
            syncExpensifyCardSettlements: 'Sync Expensify Card settlements',
            settlementJournal: {label: 'Expensify Card settlement journal', description: "Choose your settlement journal and we'll create the payment in Odoo."},
            syncTravelBillingSettlements: 'Sync Consolidated Travel Billing settlements',
            travelBillingSettlementJournal: {label: 'Consolidated Travel Billing settlement journal', description: "Choose your settlement journal and we'll create the payment in Odoo."},
            travelBillingPayableAccount: {
                label: 'Consolidated Travel Billing payable account',
            },
        },
        count: {
            workspace: 'Workspace',
            importDescription: 'Choose which coding configurations to import from COUNT.',
            accountTypesDescription: 'Your active COUNT expense accounts will import as categories.',
            enableNewAccountsTitle: 'Enable newly imported accounts',
            enableNewAccountsDescription: 'New COUNT accounts will be available as categories.',
            tagGroupsImport: 'COUNT tag groups you turn on import as tags',
            exportDescription: 'Configure how Expensify data exports to COUNT.',
            exportReimbursable: {
                label: 'Export reimbursable expenses as',
                value: 'Vendor bills',
            },
            exportDate: {
                label: 'Vendor bill date',
                description: 'Use this date when exporting reports to COUNT.',
                values: {
                    LAST_EXPENSE: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    REPORT_EXPORTED: {
                        label: 'Export date',
                        description: 'Date the report was exported to COUNT.',
                    },
                    REPORT_SUBMITTED: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Default vendor for all company cards',
                description: "Choose a default COUNT vendor for expenses that don't match automatically.",
            },
            companyCardAccount: {
                label: 'Company card account',
                description: 'Choose where to export company card transactions.',
            },
            noVendorsFound: 'No vendors found',
            noVendorsFoundDescription: 'Please add vendors in COUNT and sync the connection again',
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add bank or credit card accounts in COUNT and sync the connection again',
            cardFeedsWithBankFeed: 'Turn on the company card feeds that already have a bank feed in COUNT. Their expenses export as expense receipts, and the rest export as transactions.',
            autoSyncDescription: 'Sync COUNT and Expensify automatically, every day. Reports sync in realtime.',
            accountingMethods: {
                label: 'Export method',
                description: 'Choose when to export expenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
            syncReimbursedReports: 'Sync reimbursed reports',
            syncReimbursedReportsDescription: 'When a report is paid via ACH or marked as paid, a bill payment will be generated in this account.',
            billPaymentAccount: {
                label: 'Bill payment account',
                description: "Choose where to pay bills from and we'll create the payment in COUNT.",
            },
            billPaymentAccountHasFeed: {
                label: 'Has a bank feed in COUNT',
                description: "Turn this on if the bill payment account already has a bank feed in COUNT. Payments then come in through the feed, so we won't create them.",
            },
            syncExpensifyCardSettlements: 'Sync Expensify Card settlements',
            settlementAccount: {
                label: 'Expensify Card settlement account',
                description: "Choose your settlement account and we'll create the payment in COUNT.",
            },
            syncTravelBillingSettlements: 'Sync Consolidated Travel Billing settlements',
            travelBillingSettlementAccount: {
                label: 'Consolidated Travel Billing settlement account',
                description: "Choose your settlement account and we'll create the payment in COUNT.",
            },
            travelBillingPayableAccount: {
                label: 'Consolidated Travel Billing payable account',
            },
            noBankAccountsFoundDescription: 'Please add bank accounts in COUNT and sync the connection again',
            noPayableAccountsFoundDescription: 'Please add credit card or current liability accounts in COUNT and sync the connection again',
        },
        zohoBooks: {
            organization: 'Zoho Books organization',
            organizationSelectDescription: "Choose the organization in Zoho Books that you'd like to import data from.",
            noOrganizationsFound: 'No organizations found',
            noOrganizationsFoundDescription: 'Please add an organization in Zoho Books and sync the connection again',
            multiLocationNotSupported: "Multi-location organizations aren't supported yet",
            importDescription: 'Choose which coding configurations to import from Zoho Books.',
            accountTypesDescription: 'Your Zoho Books accounts will import as categories.',
            enableNewAccountsTitle: 'Enable newly imported accounts',
            enableNewAccountsDescription: 'New Zoho Books accounts will be available as categories.',
            reportingTagsImport: 'All Zoho Books reporting tags import as tags',
            exportDescription: 'Configure how Expensify data exports to Zoho Books.',
            exportReimbursable: {
                label: 'Export reimbursable expenses as',
                values: {
                    VENDOR_BILL: {
                        label: 'Vendor bills',
                    },
                },
            },
            exportDate: {
                label: 'Vendor bill date',
                description: 'Use this date when exporting reports to Zoho Books.',
                values: {
                    LAST_EXPENSE: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    REPORT_EXPORTED: {
                        label: 'Export date',
                        description: 'Date the report was exported to Zoho Books.',
                    },
                    REPORT_SUBMITTED: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Export company card expenses as',
                values: {
                    EXPENSE: {
                        label: 'Expenses',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Default vendor for all company cards',
                description: "Choose a default Zoho Books vendor for expenses that don't match automatically.",
            },
            companyCardAccount: {
                label: 'Company card account',
                description: 'Choose where to export company card transactions.',
            },
            exportToMultipleAccounts: 'Configure exporting to multiple accounts',
            cardProgramAccount: {
                label: 'Card program account',
                description: 'Override the workspace account for these card programs.',
                descriptionLevel2: 'Override the workspace account for this card program.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'All programs use default account';
                    }
                    return {
                        one: `${count} program with custom account`,
                        other: `${count} programs with custom accounts`,
                    };
                },
            },
            cardAccount: {
                label: 'Per-card account',
                description: 'Override the program account for individual cards.',
                descriptionLevel2: 'Override the program account for these cards.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'All cards use program accounts';
                    }
                    return {
                        one: `${count} card with custom account`,
                        other: `${count} cards with custom accounts`,
                    };
                },
            },
            noVendorsFoundDescription: 'Please add vendors in Zoho Books and sync the connection again',
            noAccountsFound: 'No accounts found',
            noAccountsFoundDescription: 'Please add accounts in Zoho Books and sync the connection again',
            autoSyncDescription: 'Sync Zoho Books and Expensify automatically, every day. Reports sync in realtime.',
            accountingMethods: {
                label: 'Export method',
                description: 'Choose when to export expenses.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                },
            },
            autoCreateVendor: 'Auto-create vendors',
            autoCreateVendorDescription: "Automatically create employees' vendor records in Zoho Books if they don't exist already.",
            syncReimbursedReports: 'Sync reimbursed reports',
            syncReimbursedReportsDescription: 'When a report is paid via ACH, a bill payment will be generated in this account.',
            billPaymentAccount: {
                label: 'Bill payment account',
                description: 'Choose the clearing account Zoho Books credits when Expensify marks a bill paid.',
            },
            syncExpensifyCardSettlements: 'Sync Expensify Card settlements',
            settlementAccount: {
                label: 'Expensify Card settlement account',
                description: "Choose your settlement account and we'll create the payment in Zoho Books.",
            },
            syncTravelBillingSettlements: 'Sync Consolidated Travel Billing settlements',
            travelBillingSettlementAccount: {
                label: 'Consolidated Travel Billing settlement account',
                description: "Choose your settlement account and we'll create the payment in Zoho Books.",
            },
            travelBillingPayableAccount: {
                label: 'Consolidated Travel Billing payable account',
            },
        },
        businessCentral: {
            businessCentralSetup: 'Dynamics 365 Business Central setup',
            prerequisitesTitle: 'Before you connect...',
            followSteps: 'Follow the steps in our How-to: Connect to Dynamics 365 Business Central instructions',
            enterCredentials: 'Enter your Dynamics 365 Business Central details',
            helpArticle: `<muted-text>Refer to this <a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">help article</a> to find this information.</muted-text>`,
            subsidiary: 'Subsidiary',
            subsidiarySelectDescription: 'Select the Dynamics 365 Business Central subsidiary to sync with this workspace.',
            noCompaniesFound: 'No companies found',
            noCompaniesFoundDescription: 'Please add a company in Dynamics 365 Business Central and sync the connection again',
            noVendorsFoundDescription: 'Please add vendors in Business Central and sync the connection again',
            importDescription: 'Choose which coding configurations to import from Dynamics 365 Business Central.',
            accountsDescription: 'Your Dynamics 365 Business Central accounts will import as categories.',
            dimensionsImportAsTags: 'All Dynamics 365 Business Central dimensions import as tags',
            customers: 'Customers',
            projects: 'Projects',
            projectsAndCustomersCannotBeEnabled: 'Projects and Customers can’t be enabled',
            projectsAndCustomersCannotBeEnabledDescription: 'Projects and Customers can only be enabled if the Export option is “Purchase Invoice”',
            items: 'Items',
            enableNewCategories: 'Enable newly imported categories',
            enableNewCategoriesDescription: 'New Dynamics 365 Business Central accounts will be available as categories.',
            exportDescription: 'Configure how Expensify data exports to Dynamics 365 Business Central.',
            exportDate: {
                label: 'Transaction date',
                description: 'Use this date when exporting reports to Dynamics 365 Business Central.',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Date of last expense',
                        description: 'Date of the most recent expense on the report.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Export date',
                        description: 'Date the report was exported to Dynamics 365 Business Central.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Submitted date',
                        description: 'Date the report was submitted for approval.',
                    },
                },
            },
            exportReimbursable: 'Export reimbursable expenses as',
            exportNonReimbursable: 'Export company card expenses as',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: 'General journal',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: 'Purchase invoices',
            },
            reimbursableAccount: {
                label: 'Reimbursable account',
                description: 'Choose where to export reimbursable expenses.',
            },
            defaultCompanyCardVendor: {
                label: 'Default company card vendor',
                description:
                    "Choose a default Dynamics 365 Business Central vendor for expenses that don't match automatically. A vendor is optional for general journal exports when a company card account is set.",
            },
            companyCardAccount: {
                label: 'Company card account',
                description: 'Choose where to export company card transactions.',
            },
            exportToMultipleAccounts: 'Configure exporting to multiple accounts',
            cardProgramAccount: {
                label: 'Card program account',
                description: 'Override the workspace account for these card programs.',
                descriptionLevel2: 'Override the workspace account for this card program.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'All programs use default account';
                    }
                    return {
                        one: `${count} program with custom account`,
                        other: `${count} programs with custom accounts`,
                    };
                },
            },
            cardAccount: {
                label: 'Per-card account',
                description: 'Override the program account for individual cards.',
                descriptionLevel2: 'Override the program account for these cards.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'All cards use program accounts';
                    }
                    return {
                        one: `${count} card with custom account`,
                        other: `${count} cards with custom accounts`,
                    };
                },
            },
            paymentMethod: {
                label: 'Payment method',
                description: 'Choose a payment method for purchase invoices so Dynamics 365 Business Central can reconcile them with your bank.',
            },
            noBankAccountsFound: 'No bank accounts found',
            noBankAccountsFoundDescription: 'Please add bank accounts in Dynamics 365 Business Central and sync the connection again',
            noPaymentMethodsFound: 'No payment methods found',
            noPaymentMethodsFoundDescription: 'Please add payment methods in Dynamics 365 Business Central and sync the connection again',
            advanced: {
                autoSyncDescription: 'Sync Dynamics 365 Business Central and Expensify automatically, every day. Reports sync in realtime.',
                accountingMethods: {
                    label: 'Export method',
                    description: 'Choose when to export expenses.',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Accrual',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Cash',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Out-of-pocket expenses will export when final approved',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Out-of-pocket expenses will export when paid',
                    },
                },
                postingMode: {
                    label: 'Posting mode',
                    description: 'Choose whether entries post automatically or require manual review first.',
                    note: 'Note: Expensify posts every open journal in the General Journal batch you chose on the Expensify Setup page in Business Central, not just the ones it created. Use a batch only for Expensify.',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: 'Create and post',
                            description: 'Post entries against the GL automatically upon export',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: 'Create only',
                            description: 'Manually post entries in Dynamics 365 Business Central after export',
                        },
                    },
                },
                autoCreateEntities: 'Auto-create employees/vendors',
                exportToNextOpenPeriod: 'Export to next open period',
                exportToNextOpenPeriodDescription: 'When a report is dated in a closed Dynamics 365 Business Central period, export it to the next open period.',
                syncReimbursedReports: 'Sync reimbursed reports',
                syncReimbursedReportsDescription: 'When a report is paid via ACH, a general journal line will be generated in this account.',
                reimbursementBankAccount: {
                    label: 'Payment bank account',
                    description: "Choose where to pay bills from and we'll create the payment in Dynamics 365 Business Central.",
                },
                syncExpensifyCardSettlements: 'Sync Expensify Card settlements',
                settlementsBankAccount: {
                    label: 'Expensify Card settlement account',
                    description: "Choose your settlement account and we'll create the payment in Dynamics 365 Business Central.",
                },
            },
        },
        type: {
            free: 'Free',
            control: 'Control',
            collect: 'Collect',
            submit: 'Submit',
        },
        companyCards: {
            balance: {
                currentBalance: 'Current balance',
                remainingLimit: 'Remaining limit',
                notAvailable: 'Not available',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) => `Current balance is reported by your bank and last updated ${lastUpdated}.`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) => `Remaining limit is reported by your bank and last updated ${lastUpdated}.`,
                currentBalanceDescriptionNoTimestamp: 'Current balance is reported by your bank.',
                remainingLimitDescriptionNoTimestamp: 'Remaining limit is reported by your bank.',
            },
            addCards: 'Add cards',
            selectCards: 'Select cards',
            fromOtherWorkspaces: 'From other workspaces',
            addWorkEmail: 'Add your work email',
            addWorkEmailDescription: 'Please add your work email and set it as your primary contact method in order to use existing feeds from other workspaces.',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: "Couldn't load card feeds",
                workspaceFeedsCouldNotBeLoadedMessage: 'An error occurred while loading workspace card feeds. Please try again or contact your administrator.',
                feedCouldNotBeLoadedTitle: "Couldn't load this feed",
                feedCouldNotBeLoadedMessage: 'An error occurred while loading this feed. Please try again or contact your administrator.',
            },
            addNewCard: {
                other: 'Other',
                fileImport: 'Import transactions from file',
                fileImportDescription: "A manual option if your bank can't send a feed.",
                createFileFeedHelpText: {
                    instructionStart: "On the next page, you'll upload a CSV of your card transactions. ",
                    templateLink: 'Download our template',
                    instructionMiddle: ' or check out our ',
                    helpGuideLink: 'help guide',
                    instructionEnd: ' before you upload.',
                },
                companyCardLayoutName: 'Company card layout name',
                cardLayoutNameRequired: 'The Company card layout name is required',
                downloadTemplate: 'Download our template',
                cardProviders: {
                    gl1025: 'American Express Corporate Cards',
                    cdf: 'Mastercard Commercial Cards',
                    vcf: 'Visa Commercial Cards',
                    stripe: 'Stripe Cards',
                },
                yourCardProvider: `Who's your card provider?`,
                whoIsYourBankAccount: 'Who’s your bank?',
                whereIsYourBankLocated: 'Where’s your bank located?',
                howDoYouWantToConnect: 'How do you want to connect to your bank?',
                learnMoreAboutOptions: `<muted-text>Learn more about these <a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">options</a>.</muted-text>`,
                commercialFeedDetails: 'Requires setup with your bank. This is typically used by larger companies and is often the best option if you qualify.',
                commercialFeedPlaidDetails: `Requires setup with your bank, but we'll guide you. This is typically limited to larger companies.`,
                directFeedDetails: 'The simplest approach. Connect right away using your master credentials. This method is most common.',
                enableFeed: {
                    title: (provider: string) => `Enable your ${provider} feed`,
                    heading: 'We have a direct integration with your card issuer and can import your transaction data into Expensify quickly and accurately.\n\nTo get started, simply:',
                    visa: 'We have global integrations with Visa, though eligibility varies by bank and card program.\n\nTo get started, simply:',
                    mastercard: 'We have global integrations with Mastercard, though eligibility varies by bank and card program.\n\nTo get started, simply:',
                    vcf: `1. Visit [this help article](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP}) for detailed instructions on how to set up your Visa Commercial Cards.\n\n2. Contact your bank to verify they support a commercial feed for your program, and ask them to enable it.\n\n3. *Once the feed is enabled and you have its details, continue to the next screen.*`,
                    gl1025: `1. Visit [this help article](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP}) to find out if American Express can enable a commercial feed for your program.\n\n2. Once the feed is enabled, Amex will send you a production letter.\n\n3. *Once you have the feed information, continue to the next screen.*`,
                    cdf: `1. Visit [this help article](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS}) for detailed instructions on how to set up your Mastercard Commercial Cards.\n\n 2. Contact your bank to verify they support a commercial feed for your program, and ask them to enable it.\n\n3. *Once the feed is enabled and you have its details, continue to the next screen.*`,
                    stripe: `1. Visit Stripe’s Dashboard, and go to [Settings](${CONST.COMPANY_CARDS_STRIPE_HELP}).\n\n2. Under Product Integrations, click Enable next to Expensify.\n\n3. Once the feed is enabled, click Submit below and we’ll work on adding it.`,
                },
                whatBankIssuesCard: 'What bank issues these cards?',
                enterNameOfBank: 'Enter name of bank',
                feedDetails: {
                    vcf: {
                        title: 'What are the Visa feed details?',
                        processorLabel: 'Processor ID',
                        bankLabel: 'Financial institution (bank) ID',
                        companyLabel: 'Company ID',
                        helpLabel: 'Where do I find these IDs?',
                    },
                    gl1025: {
                        title: `What's the Amex delivery file name?`,
                        fileNameLabel: 'Delivery file name',
                        helpLabel: 'Where do I find the delivery file name?',
                    },
                    cdf: {
                        title: `What's the Mastercard distribution ID?`,
                        distributionLabel: 'Distribution ID',
                        helpLabel: 'Where do I find the distribution ID?',
                    },
                },
                amexCorporate: 'Select this if the front of your cards say “Corporate”',
                amexBusiness: 'Select this if the front of your cards say “Business”',
                amexPersonal: 'Select this if your cards are personal',
                error: {
                    pleaseSelectProvider: 'Please select a card provider before continuing',
                    pleaseSelectBankAccount: 'Please select a bank account before continuing',
                    pleaseSelectBank: 'Please select a bank before continuing',
                    pleaseSelectCountry: 'Please select a country before continuing',
                    pleaseSelectFeedType: 'Please select a feed type before continuing',
                },
                exitModal: {
                    title: 'Something not working?',
                    prompt: "We noticed you didn't finish adding your cards. If you found an issue, let us know so we can help get things back on track.",
                    confirmText: 'Report issue',
                    cancelText: 'Skip',
                },
                duplicateFeedModal: {
                    title: 'Card feed already connected',
                    prompt: "You can't add the same card feed to the same workspace twice.",
                },
                csvColumns: {
                    cardNumber: 'Card number',
                    cardName: 'Card name',
                    postedDate: 'Date',
                    merchant: 'Merchant',
                    amount: 'Amount',
                    currency: 'Currency',
                    ignore: 'Ignore',
                    originalTransactionDate: 'Original transaction date',
                    originalAmount: 'Purchase amount',
                    originalCurrency: 'Purchase currency',
                    comment: 'Description',
                    category: 'Category',
                    tag: 'Tag',
                    uniqueID: 'Unique ID',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `Please assign a column to each of the attributes: ${missingColumns}.`,
                    duplicateColumns: (duplicateColumn: string) => `Oops! You've mapped a single field ("${duplicateColumn}") to multiple columns. Please review and try again.`,
                    cardIdentityColumn: 'Please map a card number or a card name so transactions can be matched to a card.',
                },
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: 'Last day of the month',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: 'Last business day of the month',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: 'Custom day of month',
            },
            reimbursable: {
                title: 'Reimbursable',
                description: 'Choose how card transactions should be created. New transactions will follow these rules.',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: 'Always reimbursable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: 'Always paid back to employees',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: 'Always non-reimbursable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: 'Never paid back to employees',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: 'Reimbursable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: 'Most often paid back to employees',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: 'Non-reimbursable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: 'Occasionally paid back to employees',
            },
            assign: 'Assign',
            assignCard: 'Assign card',
            findCompanyCard: 'Find company card',
            cardNumber: 'Card number',
            commercialFeed: 'Commercial feed',
            feedName: (feedName: string) => `${feedName} cards`,
            deletedFeed: 'Deleted feed',
            unavailableCard: 'Unavailable card',
            directFeed: 'Direct feed',
            whoNeedsCardAssigned: 'Who needs a card assigned?',
            chooseTheCardholder: 'Choose the cardholder',
            pleaseSelectACardholder: 'Please select a cardholder to continue',
            chooseCard: 'Choose a card',
            chooseCardFor: (assignee: string) => `Choose a card for <strong>${assignee}</strong>. Can't find the card you're looking for? <concierge-link>Let us know.</concierge-link>`,
            noActiveCards: 'No active cards on this feed',
            somethingMightBeBroken:
                '<muted-text><centered-text>Or something might be broken. Either way, if you have any questions, just <concierge-link>contact Concierge</concierge-link>.</centered-text></muted-text>',
            chooseTransactionStartDate: 'Choose a transaction start date',
            startDateDescription: "Choose your import start date. We'll sync all transactions from this date onwards.",
            editStartDateDescription: "Choose a new transaction start date. We'll sync all transactions from that date onwards, excluding those we already imported.",
            bulkEditStartDateDescription: "Choose a transaction start date for all selected cards. We'll sync transactions from that date onwards, excluding those we already imported.",
            bulkStartDateUpdated: 'Transaction start date updated',
            fromTheBeginning: 'From the beginning',
            customStartDate: 'Custom start date',
            customCloseDate: 'Custom close date',
            letsDoubleCheck: "Let's double check that everything looks right.",
            confirmationDescription: "We'll begin importing transactions immediately.",
            card: 'Card',
            cardName: 'Card name',
            brokenConnectionError: '<rbr>Card feed connection is broken. Please <a href="#">log into your bank</a> so we can establish the connection again.</rbr>',
            assignedCard: (assignee: string, link: string) => `assigned ${assignee} a ${link}! Imported transactions will appear in this chat.`,
            companyCard: 'company card',
            chooseCardFeed: 'Choose card feed',
            ukRegulation:
                'Expensify Limited is an agent of Plaid Financial Ltd., an authorised payment institution regulated by the Financial Conduct Authority under the Payment Services Regulations 2017 (Firm Reference Number: 804718). Plaid provides you with regulated account information services through Expensify Limited as its agent.',
            assignCardFailedError: 'Card assignment failed.',
            unassignCardFailedError: 'Card unassignment failed.',
            cardAlreadyAssignedError: 'This card is already assigned to a user in another workspace.',
            importTransactions: {
                title: 'Import transactions from file',
                description: 'Please adjust the settings for your file that will be applied on import.',
                cardDisplayName: 'Card display name',
                currency: 'Currency',
                transactionsAreReimbursable: 'Transactions are reimbursable',
                flipAmountSign: 'Flip amount sign',
                importButton: 'Import transactions',
            },
            assignNewCards: {
                title: 'Assign new cards',
                description: 'Get the latest cards to assign from your bank',
            },
        },
        expensifyCard: {
            issueAndManageCards: 'Issue and manage your Expensify Cards',
            getStartedIssuing: 'Get started by issuing your first virtual or physical card.',
            noCardFeedsAvailable: 'No card feeds available',
            noCardFeedsAvailableDescription: 'There are no card feeds available for this workspace.',
            addCardFeed: 'Add card feed',
            shareCardFeedPrompt: 'Confirm you want to share this card feed and transactions with the admins of this workspace.',
            verificationInProgress: 'Verification in progress...',
            verifyingTheDetails: "We're verifying a few details. Concierge will let you know when Expensify Cards are ready to issue.",
            disclaimer:
                'The Expensify Visa® Commercial Card is issued by The Bancorp Bank, N.A., Member FDIC, pursuant to a license from Visa U.S.A. Inc. and may not be used at all merchants that accept Visa cards. Apple® and the Apple logo® are trademarks of Apple Inc., registered in the U.S. and other countries. App Store is a service mark of Apple Inc. Google Play and the Google Play logo are trademarks of Google LLC.',
            euUkDisclaimer:
                'Cards provided to EEA residents are issued by Transact Payments Malta Limited and cards provided to UK residents are issued by Transact Payments Limited pursuant to license by Visa Europe Limited. Transact Payments Malta Limited is duly authorized and regulated by the Malta Financial Services Authority as a Financial Institution under the Financial Institution Act 1994. Registration number C 91879. Transact Payments Limited is authorized and regulated by the Gibraltar Financial Service Commission.',
            issueCard: 'Issue card',
            exportAsCSV: 'Export as CSV',
            csvColumnType: 'Type',
            csvColumnLimitType: 'Limit type',
            csvColumnLimit: 'Limit',
            findCard: 'Find card',
            newCard: 'New card',
            name: 'Name',
            lastFour: 'Last 4',
            statusPendingOrder: 'Pending order',
            statusShipped: 'Shipped',
            statusActive: 'Active',
            statusInactive: 'Inactive',
            limit: 'Limit',
            currentBalance: 'Current balance',
            currentBalanceDescription: 'Current balance is the sum of all posted Expensify Card transactions that have occurred since the last settlement date.',
            balanceWillBeSettledOn: (settlementDate: string) => `Balance will be settled on ${settlementDate}`,
            partialBalanceWillBeSettledOn: (amount: string, settlementDate: string) => `${amount} will be settled on ${settlementDate}`,
            settleBalance: 'Settle balance',
            settleBalanceConfirmationPrompt: 'This will settle your current balance in the next business day. Once successful, the amount will be added back to your remaining limit.',
            settleBalanceDescription: 'Choose how you want to settle your Expensify Card balance.',
            settleCurrentBalance: 'Settle current balance',
            settlePartialBalance: 'Settle partial balance',
            settlePartialBalanceAmount: 'Amount',
            settlePartialBalanceAmountHint: 'Partial amount will be rounded up to the nearest amount that matches a whole number of settled transactions.',
            settlePartialBalanceAmountTooLow: (zeroAmount: string) => `Partial amount must be greater than ${zeroAmount}`,
            settlePartialBalanceAmountAboveBalance: 'Partial amount cannot exceed current balance',
            settleBalanceAmountAboveMaximum: (maximum: string) => `Enter an amount up to ${maximum}`,
            settleBalanceNothingToSettle: 'There are no posted transactions to settle yet.',
            settlePartialBalanceExplanation:
                'This will settle a portion of your current balance in the next business day. Once successful, the amount will be added back to your remaining limit.',
            settlePartialBalanceConfirmTitle: 'Confirm amount',
            settlePartialBalanceRoundedUp: (requestedAmount: string) => `Your entered amount of ${requestedAmount} was rounded up to match a whole number of settled transactions.`,
            settlePartialBalanceConfirmAmount: (roundedAmount: string) => `Your partial settlement amount will be <strong>${roundedAmount}</strong>.`,
            settleBalanceError: 'We couldn’t queue the settlement. Please try again.',
            settleBalanceFailedSettlementError: 'You can’t settle a partial balance while a previous settlement has failed.',
            settleBalanceAlreadyQueuedError: 'A settlement is already queued for this workspace.',
            settlementFrequencyPartialWarningTitle: 'Settle current balance?',
            settlementFrequencyPartialWarningPrompt:
                'Changing your settlement frequency will settle your current balance in full in the next business day. Any queued partial settlements will be disregarded.',
            cardLimit: 'Card limit',
            remaining: 'Remaining',
            remainingLimit: 'Remaining limit',
            requestLimitIncrease: 'Request limit increase',
            remainingLimitDescription:
                'We consider a number of factors when calculating your remaining limit: your tenure as a customer, the business-related information you provided during signup, and the available cash in your business bank account. Your remaining limit can fluctuate on a daily basis.',
            earnedCashback: 'Cash back',
            earnedCashbackDescription: 'Cash back balance is based on settled monthly Expensify Card spend across your workspace.',
            issueNewCard: 'Issue new card',
            finishSetup: 'Finish setup',
            chooseBankAccount: 'Choose bank account',
            chooseExistingBank: 'Choose an existing business bank account to pay your Expensify Card balance, or add a new bank account',
            chooseExistingBankForTravelBilling: 'Choose an existing business bank account to pay your Consolidated Travel Billing balance, or add a new bank account',
            accountEndingIn: 'Account ending in',
            addNewBankAccount: 'Add a new bank account',
            settlementAccount: 'Settlement account',
            settlementAccountDescription: 'Choose an account to pay your Expensify Card balance.',
            settlementAccountInfo: (reconciliationAccountSettingsLink: string, accountNumber: string) =>
                `Make sure this account matches your <a href="${reconciliationAccountSettingsLink}">Reconciliation account</a> (${accountNumber}) so Continuous Reconciliation works properly.`,
            settlementFrequency: 'Settlement frequency',
            settlementFrequencyDescription: 'Choose how often you’ll pay your Expensify Card balance.',
            settlementFrequencyInfo: 'If you’d like to switch to monthly settlement, you’ll need to connect your bank account via Plaid and have a positive 90-day balance history.',
            monthlySettlementDate: (date: string) => `Expensify cards will settle on the ${date} of each month.`,
            applyCashbackToBill: 'Apply cash back to my Expensify bill',
            applyCashbackToBillDescription: 'Cash back from the Expensify Card will be used towards payment for your Expensify bill.',
            frequency: {
                daily: 'Daily',
                monthly: 'Monthly',
            },
            cardDetails: 'Card details',
            virtual: 'Virtual',
            physical: 'Physical',
            deactivate: 'Deactivate card',
            changeCardLimit: 'Change card limit',
            changeLimit: 'Change limit',
            smartLimitWarning: (limit: number | string) => `If you change this card’s limit to ${limit}, new transactions will be declined until you approve more expenses on the card.`,
            monthlyLimitWarning: (limit: number | string) => `If you change this card’s limit to ${limit}, new transactions will be declined until next month.`,
            fixedLimitWarning: (limit: number | string) => `If you change this card’s limit to ${limit}, new transactions will be declined.`,
            changeCardLimitType: 'Change card limit type',
            changeLimitType: 'Change limit type',
            changeCardSmartLimitTypeWarning: (limit: number | string) =>
                `If you change this card's limit type to Smart Limit, new transactions will be declined because the ${limit} unapproved limit has already been reached.`,
            changeCardMonthlyLimitTypeWarning: (limit: number | string) =>
                `If you change this card's limit type to Monthly, new transactions will be declined because the ${limit} monthly limit has already been reached.`,
            addShippingDetails: 'Add shipping details',
            addPersonalDetails: 'Add personal details',
            issuedCard: (assignee: string) => `issued ${assignee} an Expensify Card! The card will arrive in 2-3 business days.`,
            issuedCardNoShippingDetails: (assignee: string) => `issued ${assignee} an Expensify Card! The card will be shipped once shipping details are confirmed.`,
            issuedCardVirtual: (assignee: string, link: string) => `issued ${assignee} a virtual Expensify Card! The ${link} can be used right away.`,
            addedShippingDetails: (assignee: string) => `${assignee} added shipping details. Expensify Card will arrive in 2-3 business days.`,
            replacedCard: (assignee: string) => `${assignee} replaced their Expensify Card. The new card will arrive in 2-3 business days.`,
            replacedVirtualCard: (assignee: string, link: string) => `${assignee} replaced their virtual Expensify Card! The ${link} can be used right away.`,
            card: 'card',
            replacementCard: 'replacement card',
            verifyingHeader: 'Verifying',
            bankAccountVerifiedHeader: 'Bank account verified',
            verifyingBankAccount: 'Verifying bank account...',
            verifyingBankAccountDescription: 'Please wait while we confirm that this account can be used to issue Expensify Cards.',
            bankAccountVerified: 'Bank account verified!',
            bankAccountVerifiedDescription: 'You can now issue Expensify Cards to your workspace members.',
            oneMoreStep: 'One more step...',
            oneMoreStepDescription: 'Looks like we need to manually verify your bank account. Please head on over to Concierge where your instructions are waiting for you.',
            gotIt: 'Got it',
            goToConcierge: 'Go to Concierge',
        },
        categories: {
            deleteCategories: 'Delete categories',
            deleteCategoriesPrompt: 'Are you sure you want to delete these categories?',
            deleteCategory: 'Delete category',
            deleteCategoryPrompt: 'Are you sure you want to delete this category?',
            disableCategories: 'Disable categories',
            disableCategory: 'Disable category',
            enableCategories: 'Enable categories',
            enableCategory: 'Enable category',
            defaultSpendCategories: 'Default spend categories',
            spendCategoriesDescription: 'Customize how merchant spend is categorized for credit card transactions and scanned receipts.',
            deleteFailureMessage: 'An error occurred while deleting the category, please try again',
            categoryName: 'Category name',
            requiresCategory: 'Members must categorize all expenses',
            autoCategorizeNewExpenses: 'Auto-categorize new expenses',
            enableAtLeastOneCategory: 'Please enable at least one category.',
            showCategoryGLCodes: 'Show GL codes when categorizing expenses',
            needCategoryForExportToIntegration: (connectionName: string) => `All expenses must be categorized in order to export to ${connectionName}.`,
            subtitle: 'Get a better overview of where money is being spent. Use our default categories or add your own.',
            emptyCategories: {
                title: 'No categories yet',
                subtitle: 'Add a category to organize your spend.',
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Your categories are currently importing from an accounting connection.${canManage ? ` Head over to <a href="${accountingPageURL}">accounting</a> to make any changes.` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: 'An error occurred while updating the category, please try again',
            createFailureMessage: 'An error occurred while creating the category, please try again',
            addCategory: 'Add category',
            createCategoryFromSearch: (categoryName: string) => `Create “${categoryName}” category`,
            availableToMember: (memberName: string) => `Available to ${memberName}`,
            notAvailableToMember: (memberName: string) => `Not available to ${memberName}`,
            editCategory: 'Edit category',
            editCategories: 'Edit categories',
            findCategory: 'Find category',
            categoryRequiredError: 'Category name is required',
            existingCategoryError: 'A category with this name already exists',
            invalidCategoryName: 'Invalid category name',
            importedFromAccountingSoftware: 'The categories below are imported from your',
            payrollCode: 'Payroll code',
            updatePayrollCodeFailureMessage: 'An error occurred while updating the payroll code, please try again',
            glCode: 'GL code',
            updateGLCodeFailureMessage: 'An error occurred while updating the GL code, please try again',
            importCategories: 'Import categories',
            cannotDeleteOrDisableAllCategories: {
                title: 'Cannot delete or disable all categories',
                description: `At least one category must remain enabled because your workspace requires categories.`,
            },
            visibleTo: 'Visible to',
            editVisibility: 'Edit visibility',
            membersCount: ({count}: {count: number}) => ({
                one: '1 member',
                other: `${count} members`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) => `Choose which members can use the ${categoryName} category when submitting expenses.`,
            bulkVisibleToDescription: 'Choose which members can use these categories when submitting expenses.',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `Can’t disable ${categoryName}`,
                bulkTitle: 'Can’t disable these categories',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `Can’t remove access to ${categoryName}`,
                bulkRemoveAccessTitle: 'Can’t remove access to these categories',
                description: ({count}: {count: number}) => ({
                    one: '1 member would be left with no categories to choose from. Update their category visibility, then try again:',
                    other: `${count} members would be left with no categories to choose from. Update their category visibility, then try again:`,
                }),
                andMore: ({count}: {count: number}) => `and ${count} more`,
            },
        },
        moreFeatures: {
            subtitle: 'Use the toggles below to enable more features as you grow. Each feature will appear in the navigation menu for further customization.',
            spendSection: {
                title: 'Spend',
                subtitle: 'Enable functionality that helps you scale your team.',
            },
            manageSection: {
                title: 'Manage',
                subtitle: 'Add controls that help keep spend within budget.',
            },
            earnSection: {
                title: 'Earn',
                subtitle: 'Streamline your revenue and get paid faster.',
            },
            organizeSection: {
                title: 'Organize',
                subtitle: 'Group and analyze spend, record every tax paid.',
            },
            configureSection: {
                title: 'Configure',
            },
            distanceRates: {
                title: 'Distance rates',
                subtitle: 'Add, update, and enforce rates.',
                commuterExclusionsOnTitle: 'Commute exclusions are on',
                disableLockedByCommuterExclusionsPrompt: 'To turn off Distance rates, first set Exclude commutes to “Do not exclude commutes.”',
            },
            perDiem: {
                title: 'Per diem',
                subtitle: 'Set per diem rates to control daily employee spend.',
            },
            travel: {
                title: 'Travel',
                subtitle: 'Book, manage, and reconcile all your business travel.',
                disableTravelTitle: 'Turn off Consolidated Travel Billing first',
                disableTravelPrompt: 'Consolidated Travel Billing is enabled for this workspace. Turn it off before you can disable Travel.',
                disableTravelButton: 'Go to Travel settings',
                getStarted: {
                    title: 'Get started with Expensify Travel',
                    subtitle: "We just need a few more pieces of info about your business, then you'll be ready for takeoff.",
                    ctaText: "Let's go",
                },
                reviewingRequest: {
                    title: "Pack your bags, we've got your request...",
                    subtitle: "We're currently reviewing your request to enable Expensify Travel. Don't worry, we'll let you know when it's ready.",
                    ctaText: 'Request sent',
                },
                bookOrManageYourTrip: {
                    title: 'Travel booking',
                    subtitle: "Congrats! You're all set to book and manage travel on this workspace.",
                    ctaText: 'Manage travel',
                },
                settings: {
                    autoAddTripName: {
                        title: 'Add trip names to expenses',
                        subtitle: 'Automatically add trip names to expense descriptions for travel booked in Expensify.',
                    },
                    codingSync: {
                        title: 'Sync coding to Expensify Travel',
                        subtitle: "Push this workspace's categories, tags, and report fields to Expensify Travel so travelers answer them at booking time.",
                    },
                },
                members: {
                    offDescription: "Can't book travel",
                    onDescription: 'Can book travel',
                    travelAccess: 'Travel access',
                },
                travelBilling: {
                    travelBookingSection: {
                        title: 'Travel booking',
                        subtitle: "Congrats! You're all set to book and manage travel on this workspace.",
                        manageTravelLabel: 'Manage travel',
                    },
                    travelBillingSection: {
                        title: 'Consolidated Travel Billing',
                        subtitle: 'Centralize all travel spend in a monthly bill instead of paying at time of purchase.',
                        learnHow: 'Learn how.',
                        setUpNewFeed: 'Set up a new travel feed',
                        feedSelectorIntro:
                            'Your organization already has a Consolidated Travel Billing feed set up. Select it to keep this workspace’s travel spend on the same monthly bill.',
                        subsections: {
                            currentTravelSpendLabel: 'Current travel spend',
                            currentTravelSpendPaymentQueued: (amount: string) => `Payment of ${amount} is queued and will be processed soon.`,
                            currentTravelSpendInvoiceQueued: 'A new invoice for your travel spend will be created and sent to you soon.',
                            currentTravelSpendInvoicePending: (amount: string) => `An invoice for ${amount} has been sent and is awaiting payment.`,
                            currentTravelSpendCta: 'Pay balance',
                            sendInvoiceNowCta: 'Send invoice now',
                            viewOnSpend: 'View on Spend',
                            currentTravelLimitLabel: 'Current travel limit',
                            settlementAccountLabel: 'Settlement account',
                            settlementFrequencyLabel: 'Settlement frequency',
                            settlementFrequencyDescription: 'How often Expensify will pull from your business bank account to settle recent Expensify Travel transactions.',
                            monthlySpendLimitLabel: 'Monthly spend limit per member',
                            monthlySpendLimitDescription: 'The maximum amount each member can spend on travel per month.',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) => `The monthly spend limit per member can't exceed the current travel limit of ${travelLimit}.`,
                            reduceLimitTitle: 'Reduce travel spend limit?',
                            reduceLimitWarning: 'If you reduce the limit, members who have already spent more than this amount will be unable to make new travel bookings until next month.',
                            provisioningError:
                                "We weren't able to provision some of the members of your workspace for Consolidated Travel Billing. Please try again later or reach out to Concierge for assistance.",
                        },
                    },
                    disableModal: {
                        title: 'Turn off Consolidated Travel Billing?',
                        body: 'Upcoming hotel and car rental reservations may need to be re-booked with a different payment method to avoid cancellation.',
                        confirm: 'Turn off',
                    },
                    outstandingBalanceModal: {
                        title: "Can't turn off Consolidated Travel Billing",
                        body: 'You still have an outstanding travel balance. Please pay your balance first.',
                        confirm: 'Got it',
                    },
                    payBalanceModal: {
                        title: (amount: string) => `Pay balance of ${amount}?`,
                        body: 'The payment will be queued and processed shortly after. This action cannot be undone once started.',
                    },
                    sendInvoiceModal: {
                        title: (amount: string) => `Send invoice for ${amount}?`,
                        body: "We'll create an invoice for your current travel spend. Your travel limit is freed up once the invoice is paid.",
                    },
                    exportToPDF: 'Export to PDF',
                    exportToCSV: 'Export to CSV',
                    selectDateRangeError: 'Please select a date range to export',
                    invalidDateRangeError: 'The start date must be before the end date',
                    enabled: 'Consolidated Travel Billing enabled!',
                    enabledDescription: 'All travel spend on this workspace will now be centralized in a monthly bill.',
                },
                personalDetailsDescription: 'In order to book travel, please enter your legal name as it appears on your government-issued ID.',
            },
            expensifyCard: {
                title: 'Expensify Card',
                subtitle: 'Gain insights and control over spend.',
                disableCardTitle: 'Disable Expensify Card',
                disableCardPrompt: 'You can’t disable the Expensify Card because it’s already in use. Reach out to Concierge for next steps.',
                disableCardButton: 'Chat with Concierge',
                feed: {
                    title: 'Get the Expensify Card',
                    existingFeedTitle: 'Manage your Expensify Cards',
                    subTitle: 'Streamline your business expenses and save up to 50% on your Expensify bill, plus:',
                    features: {
                        cashBack: 'Cash back on every US purchase',
                        unlimited: 'Unlimited virtual cards',
                        spend: 'Spend controls and custom limits',
                    },
                    ctaTitle: 'Issue new card',
                    viewCards: 'View cards',
                },
            },
            companyCards: {
                title: 'Company cards',
                subtitle: 'Connect the cards you already have.',
                feed: {
                    title: 'Bring your own cards (BYOC)',
                    subtitle: 'Link the cards you already have for automatic transaction import, receipt matching, and reconciliation.',
                    features: {
                        support: 'Connect cards from 10,000+ banks',
                        assignCards: 'Link your team’s existing cards',
                        automaticImport: 'We’ll pull in transactions automatically',
                    },
                },
                bankConnectionError: 'Bank connection issue',
                connectWithPlaid: 'connect via Plaid',
                connectWithExpensifyCard: 'try the Expensify Card.',
                bankConnectionDescription: `Please try adding your cards again. Otherwise, you can`,
                disableCardTitle: 'Disable company cards',
                disableCardPrompt: 'You can’t disable company cards because this feature is in use. Reach out to the Concierge for next steps.',
                disableCardButton: 'Chat with Concierge',
                cardDetails: 'Card details',
                cardNumber: 'Card number',
                cardholder: 'Cardholder',
                cardName: 'Card name',
                allCards: 'All cards',
                assignedCards: 'Assigned',
                unassignedCards: 'Unassigned',
                matchesLastFourDigitsOnly: 'Matches last 4 digits only',
                integrationExport: (integration: string, type?: string) => (integration && type ? `${integration} ${type.toLowerCase()} export` : `${integration} export`),
                integrationExportTitle: (integration: string, exportPageLink?: string) =>
                    `Choose the ${integration} account where transactions should be exported.${exportPageLink ? ` Select a different <a href="${exportPageLink}">export option</a> to change the available accounts.` : ''}`,
                lastUpdated: 'Last updated',
                transactionStartDate: 'Transaction start date',
                bulkUpdateTransactionStartDate: 'Update transaction start date',
                updateCard: 'Update card',
                unassignCard: 'Unassign card',
                unassignCards: 'Unassign cards',
                unassign: 'Unassign',
                unassignCardDescription: (transactionsUrl: string) =>
                    `Unassigning this card will permanently delete all its <a href="${transactionsUrl}">unsubmitted transactions</a>, including unreported transactions and those on draft reports. This can’t be undone.`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `Unassigning will permanently delete all <a href="${transactionsUrl}">unsubmitted transactions</a> from the selected cards, including unreported transactions and those on draft reports. This can’t be undone.`,
                assignCard: 'Assign card',
                removeCard: 'Remove card',
                remove: 'Remove',
                removeCardDescription: (transactionsUrl: string) =>
                    `Removing this card will permanently delete all its <a href="${transactionsUrl}">unsubmitted transactions</a>, including unreported transactions and those on draft reports. This can’t be undone.`,
                cardFeedName: 'Card feed name',
                cardFeedNameDescription: 'Give the card feed a unique name so you can tell it apart from the others.',
                cardFeedTransaction: 'Delete transactions',
                cardFeedTransactionDescription: 'Choose whether cardholders can delete card transactions. New transactions will follow these rules.',
                cardFeedRestrictDeletingTransaction: 'Restrict deleting transactions',
                cardFeedAllowDeletingTransaction: 'Allow deleting transactions',
                removeCardFeed: 'Remove card feed',
                removeCardFeedTitle: (feedName: string) => `Remove ${feedName} feed`,
                removeCardFeedDescription: 'Are you sure you want to remove this card feed? This will unassign all cards and delete unsubmitted transactions.',
                error: {
                    feedNameRequired: 'Card feed name is required',
                    statementCloseDateRequired: 'Please select a statement close date.',
                },
                corporate: 'Restrict deleting transactions',
                personal: 'Allow cardholders to delete transactions',
                setFeedNameDescription: 'Give the card feed a unique name so you can tell it apart from the others',
                setTransactionLiabilityDescription: 'Applies to new transactions only. Admins can delete transactions with this setting disabled.',
                emptyAddedFeedTitle: 'No cards in this feed',
                emptyAddedFeedDescription: "Make sure there are cards in your bank's card feed.",
                pendingFeedTitle: `We're reviewing your request...`,
                pendingFeedDescription: `We're currently reviewing your feed details. Once that's done, we'll reach out to you via`,
                pendingBankTitle: 'Check your browser window',
                pendingBankDescription: (bankName: string) => `Please connect to ${bankName} via your browser window that just opened. If one didn’t open, `,
                pendingBankLink: 'please click here',
                giveItNameInstruction: 'Give the card a name that sets it apart from others.',
                updating: 'Updating...',
                neverUpdated: 'Never',
                noAccountsFound: 'No accounts found',
                defaultCard: 'Default card',
                exportAccount: 'Export account',
                downgradeTitle: `Can't downgrade workspace`,
                downgradeSubTitle: `This workspace can't be downgraded because multiple card feeds are connected (excluding Expensify Cards). Please <a href="#">keep only one card feed</a> to proceed.`,
                noAccountsFoundDescription: (connection: string) => `Please add the account in ${connection} and sync the connection again`,
                expensifyCardBannerTitle: 'Get the Expensify Card',
                expensifyCardBannerSubtitle: 'Enjoy cash back on every US purchase, up to 50% off your Expensify bill, unlimited virtual cards, and so much more.',
                expensifyCardBannerLearnMoreButton: 'Learn more',
                statementCloseDateTitle: 'Statement close date',
                statementCloseDateDescription: 'Let us know when your card statement closes, and we’ll create a matching statement in Expensify.',
            },
            workflows: {
                title: 'Workflows',
                subtitle: 'Configure how spend is approved and paid.',
                disableApprovalPrompt:
                    'Expensify Cards from this workspace currently rely on approval to define their Smart Limits. Please amend the limit types of any Expensify Cards with Smart Limits before disabling approvals.',
            },
            invoices: {
                title: 'Invoices',
                subtitle: 'Send and receive invoices.',
            },
            categories: {
                title: 'Categories',
                subtitle: 'Track and organize spend.',
            },
            tags: {
                title: 'Tags',
                subtitle: 'Classify costs and track billable expenses.',
            },
            taxes: {
                title: 'Taxes',
                subtitle: 'Document and reclaim eligible taxes.',
            },
            vendors: {
                title: 'Vendors',
                subtitle: 'Match card expenses to vendors imported from your accounting software.',
                disabledTitle: 'Not so fast...',
                disabledMessage: "To enable or disable this feature, you'll need to change your accounting import settings.",
            },
            reportFields: {
                title: 'Report fields',
                subtitle: 'Set up custom fields for spend.',
            },
            connections: {
                title: 'Accounting',
                subtitle: 'Sync your chart of accounts and more.',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: 'Receipt partners',
            },
            connectionsWarningModal: {
                featureEnabledTitle: 'Not so fast...',
                featureEnabledText: "To enable or disable this feature, you'll need to change your accounting import settings.",
                manageSettings: 'Manage settings',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: 'Disconnect Uber',
                description: 'Are you sure you want to disconnect this integration?',
            },
            workflowWarningModal: {
                featureEnabledTitle: 'Not so fast...',
                featureEnabledText:
                    'Expensify Cards in this workspace rely on approval workflows to define their Smart Limits.\n\nPlease change the limit types of any cards with Smart Limits before disabling workflows.',
                confirmText: 'Go to Expensify Cards',
            },
            rules: {
                title: 'Rules',
                subtitle: 'Require receipts, flag high spend, and more.',
            },
            timeTracking: {
                title: 'Time',
                subtitle: 'Set a billable hourly rate for time tracking.',
                defaultHourlyRate: 'Default hourly rate',
            },
            hr: {
                subtitle: 'Connect HR tools and keep employee approvals in sync.',
            },
        },
        reports: {
            reportsCustomTitleExamples: 'Examples:',
            customReportNamesSubtitle: `<muted-text>Customize report titles using our <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">extensive formulas</a>.</muted-text>`,
            customNameTitle: 'Default report title',
            customNameDescription: `Choose a custom name for expense reports using our <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">extensive formulas</a>.`,
            customNameInputLabel: 'Name',
            customNameEmailPhoneExample: 'Member’s email or phone: {report:submit:from}',
            customNameStartDateExample: 'Report start date: {report:startdate}',
            customNameWorkspaceNameExample: 'Workspace name: {report:workspacename}',
            customNameReportIDExample: 'Report ID: {report:id}',
            customNameTotalExample: 'Total: {report:total}.',
            preventMembersFromChangingCustomNamesTitle: 'Prevent members from changing custom report titles',
        },
        reportFields: {
            addField: 'Add field',
            delete: 'Delete field',
            deleteFields: 'Delete fields',
            findReportField: 'Find report field',
            deleteConfirmation: 'Are you sure you want to delete this report field?',
            deleteFieldsConfirmation: 'Are you sure you want to delete these report fields?',
            emptyReportFields: {
                title: 'No report fields yet',
                subtitle: 'Add a custom field (text, date, or dropdown) that appears on reports.',
            },
            subtitle: "Report fields apply to all spend and can be helpful when you'd like to prompt for extra information.",
            disableReportFields: 'Disable report fields',
            disableReportFieldsConfirmation: 'Are you sure? Text and date fields will be deleted, and lists will be disabled.',
            cannotDisableImportedReportFields: 'Report fields imported from your accounting connection cannot be disabled.',
            importedFromAccountingSoftware: 'The report fields below are imported from your',
            textType: 'Text',
            dateType: 'Date',
            dropdownType: 'List',
            formulaType: 'Formula',
            textAlternateText: 'Add a field for free text input.',
            dateAlternateText: 'Add a calendar for date selection.',
            dropdownAlternateText: 'Add a list of options to choose from.',
            formulaAlternateText: 'Add a formula field.',
            nameInputSubtitle: 'Choose a name for the report field.',
            typeInputSubtitle: 'Choose what type of report field to use.',
            initialValueInputSubtitle: 'Enter a starting value to show in the report field.',
            listValuesInputSubtitle: 'These values will appear in your report field dropdown. Enabled values can be selected by members.',
            listInputSubtitle: 'These values will appear in your report field list. Enabled values can be selected by members.',
            deleteValue: 'Delete value',
            deleteValues: 'Delete values',
            disableValue: 'Disable value',
            disableValues: 'Disable values',
            enableValue: 'Enable value',
            enableValues: 'Enable values',
            emptyReportFieldsValues: {
                title: 'No list values yet',
                subtitle: 'Add custom values to appear on reports.',
            },
            deleteValuePrompt: 'Are you sure you want to delete this list value?',
            deleteValuesPrompt: 'Are you sure you want to delete these list values?',
            listValueRequiredError: 'Please enter a list value name',
            existingListValueError: 'A list value with this name already exists',
            editValue: 'Edit value',
            listValues: 'List values',
            addValue: 'Add value',
            existingReportFieldNameError: 'A report field with this name already exists',
            reportFieldNameRequiredError: 'Please enter a report field name',
            reportFieldTypeRequiredError: 'Please choose a report field type',
            circularReferenceError: "This field can't refer to itself. Please update.",
            unsupportedFormulaValueError: (value: string) => `Formula field ${value} not recognized`,
            reportFieldInitialValueRequiredError: 'Please choose a report field initial value',
            genericFailureMessage: 'An error occurred while updating the report field. Please try again.',
        },
        invoiceFields: {
            subtitle: "Invoice fields can be helpful when you'd like to include extra information.",
            importedFromAccountingSoftware: 'The invoice fields below are imported from your',
            disableInvoiceFields: 'Disable invoice fields',
            disableInvoiceFieldsConfirmation: 'Are you sure? Invoice fields will be disabled on invoices.',
            delete: 'Delete invoice field',
            deleteConfirmation: 'Are you sure you want to delete this invoice field?',
            findInvoiceField: 'Find invoice field',
            nameInputSubtitle: 'Choose a name for the invoice field.',
            typeInputSubtitle: 'Choose what type of invoice field to use.',
            initialValueInputSubtitle: 'Enter a starting value to show in the invoice field.',
            listValuesInputSubtitle: 'These values will appear in your invoice field dropdown. Enabled values can be selected by members.',
            listInputSubtitle: 'These values will appear in your invoice field list. Enabled values can be selected by members.',
            emptyInvoiceFieldsValues: {
                title: 'No list values yet',
                subtitle: 'Add custom values to appear on invoices.',
            },
            existingInvoiceFieldNameError: 'An invoice field with this name already exists',
            invoiceFieldNameRequiredError: 'Please enter an invoice field name',
            invoiceFieldTypeRequiredError: 'Please choose an invoice field type',
            invoiceFieldInitialValueRequiredError: 'Please choose an invoice field initial value',
            addField: 'Add field',
        },
        vendors: {
            emptyTitle: 'No vendors yet',
            emptySubtitle: 'Vendors will appear here after your accounting sync completes.',
            findVendor: 'Find vendor',
            managedInAccountingSoftware: 'Vendors are managed in your',
            addVendor: 'Add vendor',
            createVendorFromSearch: (vendorName: string) => `Create “${vendorName}” vendor`,
            disabledVendorSearchMessage: (vendorName: string) => `“${vendorName}” is disabled. Enable it on the Vendors page to use it.`,
            qboCreateHelperText: (integrationName = 'QuickBooks Online') => `We'll create this vendor in ${integrationName}.`,
            vendorNameRequiredError: 'Vendor name is required',
            existingVendorError: 'A vendor with this name already exists',
            createFailureMessage: (vendorName: string, integrationName = 'QuickBooks Online') => `We couldn't create “${vendorName}” in ${integrationName}.`,
            enableVendor: 'Enable vendor',
            enableVendors: 'Enable vendors',
            disableVendor: 'Disable vendor',
            disableVendors: 'Disable vendors',
            updateFailureMessage: 'An error occurred while updating the vendor, please try again',
            externalID: 'External ID',
            defaultVendorTooltipPrefix: 'To disable this vendor, change your',
            accountingExportSettings: 'accounting export settings',
        },
        tags: {
            tagName: 'Tag name',
            requiresTag: 'Members must tag all expenses',
            showTagGLCodes: 'Show GL codes when selecting a tag',
            showTagGLCodesSubtitle: "If a GL code isn't displayed, it isn't available for that tag in your accounting system.",
            trackBillable: 'Track billable expenses',
            customTagName: 'Custom tag name',
            enableTag: 'Enable tag',
            enableTags: 'Enable tags',
            requireTag: 'Require tag',
            requireTags: 'Require tags',
            notRequireTags: 'Don’t require',
            disableTag: 'Disable tag',
            disableTags: 'Disable tags',
            addTag: 'Add tag',
            editTag: 'Edit tag',
            editTags: 'Edit tags',
            findTag: 'Find tag',
            subtitle: 'Tags add more detailed ways to classify costs.',
            // TODO: Add a actual link to the help article https://github.com/Expensify/App/issues/63612
            subtitleWithDependentTags: (importSpreadsheetLink: string, canReimport = true) =>
                `<muted-text>Tags add more detailed ways to classify costs. You are using <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">dependent tags</a>.${canReimport ? ` You can <a href="${importSpreadsheetLink}">reimport a spreadsheet</a> to update your tags.` : ''}</muted-text>`,
            emptyTags: {
                title: 'No tags yet',
                //  We need to remove the subtitle and use the below one when we remove the canUseMultiLevelTags beta
                subtitle: 'Add a tag to track projects, locations, departments, and more.',
                subtitleHTML: `<muted-text><centered-text>Add tags to track projects, locations, departments, and more. <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">Learn more</a> about formatting tag files for import.</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Your tags are currently importing from an accounting connection.${canManage ? ` Head over to <a href="${accountingPageURL}">accounting</a> to make any changes.` : ''}</centered-text></muted-text>`,
            },
            deleteTag: 'Delete tag',
            deleteTags: 'Delete tags',
            deleteTagConfirmation: 'Are you sure that you want to delete this tag?',
            deleteTagsConfirmation: 'Are you sure that you want to delete these tags?',
            deleteFailureMessage: 'An error occurred while deleting the tag, please try again',
            tagRequiredError: 'Tag name is required',
            existingTagError: 'A tag with this name already exists',
            invalidTagNameError: 'Tag name cannot be 0. Please choose a different value.',
            genericFailureMessage: 'An error occurred while updating the tag, please try again',
            importedFromAccountingSoftware: 'Tags are managed in your',
            employeesSeeTagsAs: 'Employees see tags as',
            glCode: 'GL code',
            updateGLCodeFailureMessage: 'An error occurred while updating the GL code, please try again',
            tagRules: 'Tag rules',
            approverDescription: 'Approver',
            importTags: 'Import tags',
            appendCustomTagList: 'Append custom tag list',
            importTagsSupportingText: 'Code your expenses with one type of tag or many.',
            configureMultiLevelTags: 'Configure your list of tags for multi-level tagging.',
            importMultiLevelTagsSupportingText: `Here's a preview of your tags. If everything looks good, click below to import them.`,
            importMultiLevelTags: {
                firstRowTitle: 'The first row is the title for each tag list',
                independentTags: 'These are independent tags',
                glAdjacentColumn: 'There is a GL code in the adjacent column',
            },
            tagLevel: {
                singleLevel: 'Single level of tags',
                multiLevel: 'Multi-level tags',
            },
            switchSingleToMultiLevelTagWarning: {
                title: 'Switch Tag Levels',
                prompt1: 'Switching tag levels will erase all current tags.',
                prompt2: ' We suggest you first',
                prompt3: ' download a backup',
                prompt4: ' by exporting your tags.',
                prompt5: ' Learn more',
                prompt6: ' about tag levels.',
            },
            overrideMultiTagWarning: {
                title: 'Import tags',
                prompt1: 'Are you sure?',
                prompt2: ' The existing tags will be overridden, but you can',
                prompt3: ' download a backup',
                prompt4: ' first.',
            },
            importedTagsMessage: (columnCounts: number) =>
                `We found *${columnCounts} columns* in your spreadsheet. Select *Name* next to the column that contains tags names. You can also select *Enabled* next to the column that sets tags status.`,
            cannotDeleteOrDisableAllTags: {
                title: 'Cannot delete or disable all tags',
                description: `At least one tag must remain enabled because your workspace requires tags.`,
            },
            cannotMakeAllTagsOptional: {
                title: 'Cannot make all tags optional',
                description: `At least one tag must remain required because your workspace settings require tags.`,
            },
            cannotMakeTagListRequired: {
                title: 'Cannot make tag list required',
                description: 'You can only make a tag list required if your policy has multiple tag levels configured.',
            },
            tagCount: () => ({
                one: '1 Tag',
                other: (count: number) => `${count} Tags`,
            }),
        },
        taxes: {
            subtitle: 'Add tax names, rates, and set defaults.',
            addRate: 'Add rate',
            workspaceDefault: 'Workspace currency default',
            foreignDefault: 'Foreign currency default',
            customTaxName: 'Custom tax name',
            value: 'Value',
            taxReclaimableOn: 'Tax reclaimable on',
            taxRate: 'Tax rate',
            taxRates: 'Tax rates',
            findTaxRate: 'Find tax rate',
            error: {
                taxRateAlreadyExists: 'This tax name is already in use',
                taxCodeAlreadyExists: 'This tax code is already in use',
                valuePercentageRange: 'Please enter a valid percentage between 0 and 100',
                customNameRequired: 'Custom tax name is required',
                deleteFailureMessage: 'An error occurred while deleting the tax rate. Please try again or ask Concierge for help.',
                updateFailureMessage: 'An error occurred while updating the tax rate. Please try again or ask Concierge for help.',
                createFailureMessage: 'An error occurred while creating the tax rate. Please try again or ask Concierge for help.',
                updateTaxClaimableFailureMessage: 'The reclaimable portion can’t be more than the distance rate amount',
            },
            deleteTaxConfirmation: 'Are you sure you want to delete this tax?',
            deleteMultipleTaxConfirmation: (taxAmount: number) => `Are you sure you want to delete ${taxAmount} taxes?`,
            actions: {
                delete: 'Delete rate',
                deleteMultiple: 'Delete rates',
                enable: 'Enable rate',
                disable: 'Disable rate',
                enableTaxRates: () => ({
                    one: 'Enable rate',
                    other: 'Enable rates',
                }),
                disableTaxRates: () => ({
                    one: 'Disable rate',
                    other: 'Disable rates',
                }),
            },
            importedFromAccountingSoftware: 'The taxes below are imported from your',
            taxCode: 'Tax code',
            updateTaxCodeFailureMessage: 'An error occurred while updating the tax code, please try again',
        },
        duplicateWorkspace: {
            title: 'Name your new workspace',
            selectFeatures: 'Select features to copy',
            whichFeatures: 'Which features do you want to copy over to your new workspace?',
            confirmDuplicate: '\n\nDo you want to continue?',
            categories: 'categories and your auto-categorization rules',
            reimbursementAccount: 'reimbursement account',
            welcomeNote: 'Please start using my new workspace',
            delayedSubmission: 'delayed submission',
            merchantRules: 'Expense defaults',
            merchantRulesCount: () => ({
                one: '1 expense default',
                other: (count: number) => `${count} expense defaults`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}: {newWorkspaceName?: string; totalMembers?: number}) =>
                `You’re about to create and share ${newWorkspaceName ?? ''} with ${totalMembers ?? 0} members from the original workspace.`,
            error: 'An error occurred while duplicating your new workspace. Please try again.',
        },
        emptyDomain: {
            title: 'Enhance your security with domains',
            subtitle: 'Require members on your domain to log in via single sign-on, restrict workspace creation, and more.',
        },
        copyPolicySettings: {
            title: 'Copy settings',
            error: 'An error occurred while copying workspace settings. Please try again.',
            selectWorkspaces: {
                title: 'Select workspaces',
                description: 'Choose the workspaces you want to copy settings to, then select the settings you’d like to copy.',
                searchPlaceholder: 'Search workspaces',
            },
            selectSettings: {
                title: 'Select settings',
                description: 'Select the settings to overwrite on your existing workspaces.',
                accountingMismatch: ({part}: {part: string}) => `You can only copy ${part} if all workspaces use the same accounting system and company connection.`,
                travelAddressMismatch: 'You can only copy travel if every selected workspace has a company address.',
                currencyBlockedByBankAccount: "You can only copy currency if every selected workspace with a connected bank account uses the source workspace's currency.",
            },
            confirmSettings: {
                title: 'Let’s make sure everything looks right.',
                description: ({workspaceName}: {workspaceName: string}) => `We’ll copy the following settings from <strong>${workspaceName}</strong> to the workspaces you’ve specified.`,
            },
            confirmWorkflows: {
                continue: 'Continue without members',
                description: 'Copying Workflows without Members will not copy approval workflows. Submission and payment settings will still be copied.',
            },
            confirmMembers: {
                title: 'Copy members',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `Are you sure you want to replace the members of ${targetWorkspaceName} with the members from this workspace?`,
                    other: `Are you sure you want to replace the members of ${count} workspaces with the members from this workspace?`,
                }),
            },
            upgrade: {
                title: 'Some features require a Control plan',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) =>
                    `${workspaceName} uses ${features}, which require a Control plan.\n\nTo bring these features to your other workspaces, upgrade them to continue.\n\nThe Control plan starts at $9 per active member per month.`,
                controlOnlySettings: {
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan".
                    customRoles: 'custom member roles',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan".
                    advancedApproval: 'advanced approval workflows',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan".
                    autoApproval: 'auto-approval limits',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan".
                    autoPay: 'auto-reimbursement limits',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan". General ledger and payroll codes set on categories.
                    categoryCodes: 'category GL and payroll codes',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan". Spend limits and required fields set on categories.
                    categoryLimits: 'category limits and requirements',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan". General ledger codes set on tags; "tag" is not a verb here.
                    tagGLCodes: 'tag GL codes',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan".
                    multiLevelTags: 'multi-level tags',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan". "renamed" is an adjective here.
                    customTaxCodes: 'renamed tax codes',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan".
                    reportFields: 'report fields',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan". Report names that members cannot change.
                    lockedReportTitles: 'locked report titles',
                    // @context Noun phrase listed mid-sentence in "Workspace uses X and Y, which require a Control plan". "Control" is the plan name.
                    controlConnection: 'Control-only accounting connections',
                },
            },
            progress: {
                copyInProgressTitle: 'Copy in progress...',
                copyInProgressDescription: 'You can either wait for the process to finish or Concierge can let you know when it’s done.',
                letMeKnowPrompt: 'Let me know when it’s done',
                conciergeNotificationTitle: 'Concierge will let you know',
                conciergeNotificationDescription: 'When the process is completed, Concierge will send you a message.',
                copyCompleted: 'Your workspace settings have been copied.',
                copyFailedTitle: 'Copy failed',
            },
        },
        emptyWorkspace: {
            title: 'No workspaces yet',
            subtitle: 'Create a workspace to manage your expenses, reimbursements, and company cards.',
            createAWorkspaceCTA: 'Get Started',
            features: {
                trackAndCollect: 'Track and collect receipts',
                reimbursements: 'Reimburse employees',
                companyCards: 'Manage company cards',
            },
            notFound: 'No workspace found',
            description: 'Rooms are a great place to discuss and work with multiple people. To begin collaborating, create or join a workspace',
        },
        new: {
            newWorkspace: 'New workspace',
            getTheExpensifyCardAndMore: 'Get the Expensify Card and more',
            confirmWorkspace: 'Confirm Workspace',
            myGroupWorkspace: ({workspaceNumber}: {workspaceNumber?: number}) => `My Group Workspace${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName: string, workspaceNumber?: number) => `${userName}'s Workspace${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
        },
        people: {
            genericFailureMessage: 'An error occurred removing a member from the workspace, please try again',
            approveOnlyRoleBlockedTitle: 'Can’t change this role',
            approveOnlyRoleBlockedConfirm: 'Got it',
            approveOnlyRoleBlockedDescription: 'Approve-only members can’t create expenses on this workspace. These need to be resolved first:',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: 'A card is assigned to them on this workspace. A Workspace Admin or Card Admin needs to unassign it first.',
                isRestrictedByDomainGroup: 'This workspace is the Preferred workspace for a domain group they’re in. A Domain Admin needs to change it first.',
                isDefaultPolicy: 'This is their default workspace. They’ll need to set a different one before you can update their role.',
            },
            removeMembersPrompt: ({memberName}: {memberName: string}) => ({
                one: `Are you sure you want to remove ${memberName}?`,
                other: 'Are you sure you want to remove these members?',
            }),
            removeMembersWarningPrompt: (memberName: string, ownerName: string) =>
                `${memberName} is an approver in this workspace. When you unshare this workspace with them, we’ll replace them in the approval workflow with the workspace owner, ${ownerName}`,
            removeMembersTitle: () => ({
                one: 'Remove member',
                other: 'Remove members',
            }),
            findMember: 'Find member',
            workArrangement: 'Work arrangement',
            officeBased: 'Office-based',
            noRegularWorkspace: 'Remote or mobile',
            workArrangementPage: {
                title: 'Work arrangement',
                optionOfficeBasedHelp: 'Member commutes to an office. Ordinary commutes are excluded from reimbursement.',
                optionNoRegularWorkspaceHelp: "Member works from home or travels between locations with no regular office, so commute rules don't apply.",
                futureOnlyNote: 'Changes apply only to future mileage calculations. Existing mileage expenses are not recalculated.',
            },
            officeLocation: 'Office location',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name} (${address})`,
            categoryVisibility: 'Category visibility',
            allCategories: 'All categories',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 category',
                other: `${count} categories`,
            }),
            categoryVisibilityRequiredModal: {
                title: 'Members must have at least one category',
                description: 'Select at least one category this member can use.',
            },
            tagVisibility: (tagListName: string) => `${tagListName} visibility`,
            allTags: 'All tags',
            tagsCount: ({count}: {count: number}) => ({
                one: '1 tag',
                other: `${count} tags`,
            }),
            tagVisibilityRequiredModal: {
                title: 'Members must have at least one tag',
                description: (tagListName: string) => `Select at least one ${tagListName} this member can use.`,
            },
            changeOfficeLocation: 'Change office location',
            changeWorkArrangement: 'Change work arrangement',
            editCategoryVisibility: 'Edit category visibility',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `Set ${categoryCount} for ${memberCount}. This replaces their current category visibility.`,
            removeWorkspaceMemberButtonTitle: 'Remove from workspace',
            removeGroupMemberButtonTitle: 'Remove from group',
            removeRoomMemberButtonTitle: 'Remove from chat',
            removeMemberPrompt: (memberName: string) => `Are you sure you want to remove ${memberName}?`,
            removeMemberTitle: 'Remove member',
            transferOwner: 'Transfer owner',
            changeRole: 'Change role',
            makeMember: () => ({
                one: 'Make member',
                other: 'Make members',
            }),
            makeAdmin: () => ({
                one: 'Make workspace admin',
                other: 'Make workspace admins',
            }),
            makeGroupAdmin: () => ({
                one: 'Make admin',
                other: 'Make admins',
            }),
            makeAuditor: () => ({
                one: 'Make auditor',
                other: 'Make auditors',
            }),
            makeGuest: () => ({
                one: 'Make guest',
                other: 'Make guests',
            }),
            makeCardAdmin: () => ({
                one: 'Make card admin',
                other: 'Make card admins',
            }),
            makePeopleAdmin: () => ({
                one: 'Make people admin',
                other: 'Make people admins',
            }),
            makePaymentsAdmin: () => ({
                one: 'Make payments admin',
                other: 'Make payments admins',
            }),
            selectAll: 'Select all',
            error: {
                genericAdd: 'There was a problem adding this workspace member',
                cannotRemove: "You can't remove yourself or the workspace owner",
                genericRemove: 'There was a problem removing that workspace member',
            },
            makeApproveOnly: () => ({
                one: 'Make approve only',
                other: 'Make approve only members',
            }),
            addedWithPrimary: 'Some members were added with their primary logins.',
            invitedBySecondaryLogin: (secondaryLogin: string) => `Added by secondary login ${secondaryLogin}.`,
            workspaceMembersCount: (count: number) => `Total workspace members: ${count}`,
            newRolesBanner: {
                title: 'New roles available',
                subtitle: '<label-text>Give members just the access they need with new <strong>Approve-only</strong> and <strong>Guest</strong> roles.</label-text>',
            },
            configureHRSync: (providerName: string) => `Configure ${providerName} sync.`,
            syncWithHR: (providerName: string) => `Sync with ${providerName}`,
            allMembers: 'All members',
            admins: 'Workspace Admins',
            cardAdmins: 'Card Admins',
            integrationAdmins: 'Integration Admins',
            peopleAdmins: 'People Admins',
            paymentsAdmins: 'Payments Admins',
            approvers: 'Approvers',
            auditors: 'Auditors',
            approveOnly: 'Approve-only',
            guests: 'Guests',
            editors: 'Editors',
            members: 'Members',
            emptyRoleFilter: {
                title: 'No members match this filter',
                subtitle: 'Invite a member or change the filter above.',
            },
            importMembers: 'Import members',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) =>
                `If you remove ${approver} from this workspace, we'll replace them in the approval workflow with ${workspaceOwner}, the workspace owner.`,
            removeMemberPromptPendingApproval: (memberName: string) =>
                `${memberName} has outstanding expense reports to approve. Please ask them to approve, or take control of their reports before removing them from the workspace.`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) =>
                `You can't remove ${memberName} from this workspace. Please set a new reimburser in Workflows > Make or track payments, then try again.`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `You can't remove ${memberName} from this workspace while they have an Expensify Card. Please deactivate their card in Workspace > Expensify Card, then try again.`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `If you remove ${memberName} from this workspace, we'll replace them as the preferred exporter with ${workspaceOwner}, the workspace owner.`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `If you remove ${memberName} from this workspace, we'll replace them as the technical contact with ${workspaceOwner}, the workspace owner.`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) =>
                `${memberName} has an outstanding processing report to take action on. Please ask them to complete the required action before removing them from the workspace.`,
        },
        card: {
            getStartedIssuing: 'Get started by issuing your first virtual or physical card.',
            issueCard: 'Issue card',
            chooseRule: 'Choose a rule',
            searchRules: 'Find spend rule',
            issueNewCard: {
                whoNeedsCard: 'Who needs a card?',
                inviteNewMember: 'Invite new member',
                findMember: 'Find member',
                chooseCardType: 'Choose a card type',
                physicalCard: 'Physical card',
                physicalCardDescription: 'Great for the frequent spender',
                virtualCard: 'Virtual card',
                virtualCardDescription: 'Instant and flexible',
                chooseLimitType: 'Choose a limit type',
                smartLimit: 'Smart Limit',
                smartLimitDescription: 'Spend up to a certain amount before requiring approval',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>Spend up to a certain amount before requiring approval. ${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">Enable approvals</a>` : 'Enable approvals'} to select this option.</muted-text-label>`,
                monthly: 'Monthly',
                monthlyDescription: 'Limit renews monthly',
                fixedAmount: 'Fixed amount',
                fixedAmountDescription: 'Spend until the limit is reached',
                setLimit: 'Set a limit',
                cardLimitError: 'Please enter an amount less than $21,474,836',
                giveItName: 'Give it a name',
                giveItNameInstruction: 'Make it unique enough to tell apart from other cards. Specific use cases are even better!',
                cardName: 'Card name',
                letsDoubleCheck: 'Let’s double check that everything looks right.',
                willBeReadyToUse: 'This card will be ready to use immediately.',
                willBeReadyToShip: 'This card will be ready to ship immediately.',
                cardholder: 'Cardholder',
                cardholderName: 'Cardholder name',
                cardholderContact: 'Cardholder contact',
                cardType: 'Card type',
                limit: 'Limit',
                limitType: 'Limit type',
                disabledApprovalForSmartLimitError: 'Please enable approvals in <strong>Workflows > Add approvals</strong> before setting up smart limits',
                singleUse: 'Single-use',
                singleUseDescription: 'Expires after one transaction',
                validFrom: 'Valid from',
                startDate: 'Start date',
                endDate: 'End date',
                noExpirationHint: "A card without an expiration date won't expire",
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `Valid from ${startDate} to ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} to ${endDate}`,
                combineWithExpiration: 'Combine with expiration options for additional spend control',
                enterValidDate: 'Enter a valid date',
                expirationDate: 'Expiration date',
                limitAmount: 'Limit amount',
                setCardRules: 'Set card rules',
                addSpendRule: 'Add spend rule',
                addExpirationDate: 'Add expiration date',
                addExpirationDateDescription: 'If no specific date is set, card will expire based on the existing expiration date on the card',
                amount: 'Amount',
                copyExisting: 'Copy existing',
                createNew: 'Create new',
                spendRulesEmptyStateTitle: 'No rules to choose from',
                spendRulesEmptyStateSubtitle: 'No rules yet. You can create one from the previous screen.',
                enterShippingAddress: 'Enter shipping address',
                shippingAddressDescription: 'Tell us where we should send the new card.',
                promptCardholder: 'Prompt cardholder',
                promptCardholderDescription: 'The cardholder will be prompted to enter or confirm their shipping address.',
                enterAddress: 'Enter address',
                enterAddressDescription: 'Enter a shipping address for the card (e.g., the cardholder’s home address or an office address).',
                shippingAddress: 'Shipping address',
                enterPhoneNumber: 'Enter phone number',
                phoneNumberDescription: "The cardholder doesn't have a phone number yet, and we need one to ship the card.",
            },
            deactivateCardModal: {
                deactivate: 'Deactivate',
                deactivateCard: 'Deactivate card',
                deactivateConfirmation: 'Deactivating this card will decline all future transactions and can’t be undone.',
            },
            deactivatedCard: {
                title: 'Card deactivated',
                heading: 'Card deactivated. Issue a new one?',
                description: 'The card has been successfully deactivated. Do you want to issue a new card to this member?',
            },
        },
        accounting: {
            settings: 'settings',
            title: 'Connections',
            qbo: 'QuickBooks Online',
            intuitEnterpriseSuite: 'Intuit Enterprise Suite',
            qbd: 'QuickBooks Desktop',
            xero: 'Xero',
            netsuite: 'NetSuite',
            intacct: 'Sage Intacct',
            rillet: 'Rillet',
            dualEntry: 'DualEntry',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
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
                `There's an error with a connection that's been set up in Expensify Classic. [Go to Expensify Classic to fix this issue.](${oldDotPolicyConnectionsURL})`,
            errorODIntegrationNonAdmin: "There's an error with a connection that's been set up in Expensify Classic. Contact a workspace admin to fix this issue.",
            goToODToSettings: 'Go to Expensify Classic to manage your settings.',
            goToODToSettingsNonAdmin: 'This connection is managed in Expensify Classic. Contact a workspace admin to manage its settings.',
            integrationWaitlist: {
                comingSoon: 'Coming soon',
                joinWaitlist: 'Join waitlist',
                onWaitlist: 'You’re on the waitlist',
                onWaitlistButton: 'On waitlist',
                onTheList: 'You’re on the list!',
                waitlistDescription: 'Concierge will send you a message to let you know when this integration is ready and how to connect.',
            },
            setup: 'Connect',
            connectToSandbox: 'Connect to sandbox',
            connectPage: {
                title: (integrationName: string) => `Connect to ${integrationName}`,
                importChartOfAccounts: 'Import chart of accounts',
                importCodingFields: 'Import coding fields',
                exportApprovedExpenses: 'Export approved expenses',
                exportPaymentsAndSettlements: 'Export payments and settlements',
            },
            lastSync: (relativeDate: string) => `Last synced ${relativeDate}`,
            notSync: 'Not synced',
            import: 'Import',
            export: 'Export',
            advanced: 'Advanced',
            other: 'Other',
            syncNow: 'Sync now',
            disconnect: 'Disconnect',
            reinstall: 'Reinstall connector',
            disconnectTitle: (connectionName = 'integration') => `Disconnect ${connectionName}`,

            syncError: (connectionName: string) => `Can't connect to ${connectionName}`,
            accounts: 'Chart of accounts',
            taxes: 'Taxes',
            imported: 'Imported',
            notImported: 'Not imported',
            importAsCategory: 'Imported as categories',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: 'Imported',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: 'Imported as tags',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: 'Imported',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: 'Not imported',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: 'Not imported',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: 'Imported as report fields',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'NetSuite employee default',
            },
            disconnectPrompt: (connectionName = 'this integration') => `Are you sure you want to disconnect ${connectionName}?`,
            reconnect: 'Reconnect',
            enterCredentials: 'Enter your credentials',
            updateCredentials: 'Update credentials',
            qboConnectionExpiring: ({date}: {date: string}) => `Your QuickBooks Online connection expires on ${date}.`,
            qboConnectionExpired: ({date}: {date: string}) => `Your QuickBooks Online connection expired on ${date}.`,
            netSuiteOAuthMigrationRequired: 'Upgrade your NetSuite connection to OAuth 2.0 by February 2027.',
            netSuiteOAuthMigrationRequiredUrgent: 'Your NetSuite connection requires immediate upgrade to OAuth 2.0.',
            netSuiteOAuthUpgradeNow: 'Upgrade now',
            claimOffer: {
                xero: {
                    headline: 'Get Xero free for 6 months!',
                    description: '<muted-text><centered-text>New to Xero? Expensify customers get 6 months free. Claim your offer below.</centered-text></muted-text>',
                    connectButton: 'Connect to Xero',
                },
                uber: {
                    headerTitle: 'Uber for Business',
                    headline: 'Get 5% off Uber rides',
                    description: `<muted-text><centered-text>Activate Uber for Business through Expensify and save 5% on all business rides through June. <a href="${CONST.UBER_TERMS_LINK}">Terms apply.</a></centered-text></muted-text>`,
                    connectButton: 'Connect to Uber for Business',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return 'Importing customers';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return 'Importing employees';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return 'Importing accounts';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return 'Importing classes';
                        case 'quickbooksOnlineImportLocations':
                            return 'Importing locations';
                        case 'quickbooksOnlineImportProcessing':
                            return 'Processing imported data';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return 'Syncing reimbursed reports and bill payments';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return 'Importing tax codes';
                        case 'quickbooksOnlineCheckConnection':
                            return `Checking ${integrationName} connection`;
                        case 'quickbooksOnlineImportMain':
                            return `Importing ${integrationName} data`;
                        case 'startingImportXero':
                            return 'Importing Xero data';
                        case 'startingImportQBO':
                            return `Importing ${integrationName} data`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return 'Importing QuickBooks Desktop data';
                        case 'quickbooksDesktopImportTitle':
                            return 'Importing title';
                        case 'quickbooksDesktopImportApproveCertificate':
                            return 'Importing approve certificate';
                        case 'quickbooksDesktopImportDimensions':
                            return 'Importing dimensions';
                        case 'quickbooksDesktopImportSavePolicy':
                            return 'Importing save policy';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return 'Still syncing data with QuickBooks... Please make sure the Web Connector is running';
                        case 'quickbooksOnlineSyncTitle':
                            return `Syncing ${integrationName} data`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return 'Loading data';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return 'Updating categories';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return 'Updating customers/projects';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return 'Updating people list';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return 'Updating report fields';
                        case 'jobDone':
                            return 'Waiting for imported data to load';
                        case 'xeroSyncImportChartOfAccounts':
                            return 'Syncing chart of accounts';
                        case 'xeroSyncImportCategories':
                            return 'Syncing categories';
                        case 'xeroSyncImportCustomers':
                            return 'Syncing customers';
                        case 'xeroSyncXeroReimbursedReports':
                            return 'Marking Expensify reports as reimbursed';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return 'Marking Xero bills and invoices as paid';
                        case 'xeroSyncImportTrackingCategories':
                            return 'Syncing tracking categories';
                        case 'xeroSyncImportBankAccounts':
                            return 'Syncing bank accounts';
                        case 'xeroSyncImportTaxRates':
                            return 'Syncing tax rates';
                        case 'xeroCheckConnection':
                            return 'Checking Xero connection';
                        case 'xeroSyncTitle':
                            return 'Syncing Xero data';
                        case 'netSuiteSyncConnection':
                            return 'Initializing connection to NetSuite';
                        case 'netSuiteSyncCustomers':
                            return 'Importing customers';
                        case 'netSuiteSyncInitData':
                            return 'Retrieving data from NetSuite';
                        case 'netSuiteSyncImportTaxes':
                            return 'Importing taxes';
                        case 'netSuiteSyncImportItems':
                            return 'Importing items';
                        case 'netSuiteSyncData':
                            return 'Importing data into Expensify';
                        case 'netSuiteSyncAccounts':
                            return 'Syncing accounts';
                        case 'netSuiteSyncCurrencies':
                            return 'Syncing currencies';
                        case 'netSuiteSyncCategories':
                            return 'Syncing categories';
                        case 'netSuiteSyncReportFields':
                            return 'Importing data as Expensify report fields';
                        case 'netSuiteSyncTags':
                            return 'Importing data as Expensify tags';
                        case 'netSuiteSyncUpdateConnectionData':
                            return 'Updating connection info';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return 'Marking Expensify reports as reimbursed';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return 'Marking NetSuite bills and invoices as paid';
                        case 'netSuiteImportVendorsTitle':
                            return 'Importing vendors';
                        case 'netSuiteImportCustomListsTitle':
                            return 'Importing custom lists';
                        case 'netSuiteSyncImportCustomLists':
                            return 'Importing custom lists';
                        case 'netSuiteSyncImportSubsidiaries':
                            return 'Importing subsidiaries';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return 'Importing vendors';
                        case 'intacctCheckConnection':
                            return 'Checking Sage Intacct connection';
                        case 'intacctImportDimensions':
                            return 'Importing Sage Intacct dimensions';
                        case 'intacctImportTitle':
                            return 'Importing Sage Intacct data';
                        case 'financialForceSyncTitle':
                            return 'Syncing Certinia data';
                        case 'financialForceSyncStep':
                            return 'Syncing Certinia connection';
                        case 'financialForceSyncCategories':
                            return 'Importing categories';
                        case 'financialForceSyncTags':
                            return 'Importing tags';
                        case 'financialForceSyncVendors':
                            return 'Importing vendors';
                        case 'financialForceSyncContacts':
                            return 'Importing contacts';
                        case 'financialForceSyncCompanies':
                            return 'Importing companies';
                        case 'financialForceSyncUsers':
                            return 'Importing users';
                        case 'financialForceSyncDimensions':
                            return 'Importing dimensions';
                        case 'financialForceMarkAsReimbursed':
                            return 'Marking reports as reimbursed';
                        case 'rilletSyncTitle':
                            return 'Syncing Rillet data';
                        case 'rilletSyncConnection':
                            return 'Initializing connection to Rillet';
                        case 'rilletSyncImportData':
                            return 'Loading data';
                        case 'dualEntrySyncTitle':
                            return 'Syncing DualEntry data';
                        case 'dualEntrySyncConnection':
                            return 'Initializing connection to DualEntry';
                        case 'dualEntrySyncImportData':
                            return 'Loading data';
                        case 'dualEntrySyncPayments':
                            return 'Syncing vendor payments';
                        case 'dualEntrySyncCardSettlements':
                            return 'Syncing card settlements';
                        case 'dualEntrySyncTravelSettlements':
                            return 'Syncing travel settlements';
                        case 'campfireSyncTitle':
                            return 'Syncing Campfire data';
                        case 'campfireSyncConnection':
                            return 'Initializing connection to Campfire';
                        case 'zohoBooksSyncTitle':
                            return 'Syncing Zoho Books data';
                        case 'zohoBooksSyncConnection':
                            return 'Initializing connection to Zoho Books';
                        case 'odooSyncSubsidiaries':
                            return 'Syncing companies';
                        case 'odooSyncAccounts':
                            return 'Syncing chart of accounts';
                        case 'odooSyncAnalyticPlans':
                            return 'Syncing analytic plans';
                        case 'odooSyncTaxRates':
                            return 'Syncing tax rates';
                        case 'odooSyncVendors':
                            return 'Syncing vendors';
                        case 'odooSyncJournals':
                            return 'Syncing journals';
                        case 'odooSyncPayments':
                            return 'Syncing vendor payments';
                        case 'odooSyncCardSettlements':
                            return 'Syncing card settlements';
                        case 'odooSyncTravelSettlements':
                            return 'Syncing travel settlements';
                        case 'odooSyncConnection':
                            return 'Initializing connection to Odoo';
                        case 'countSyncTitle':
                            return 'Syncing COUNT data';
                        case 'countSyncConnection':
                            return 'Initializing connection to COUNT';
                        case 'countSyncImportData':
                            return 'Loading data';
                        case 'countSyncPayments':
                            return 'Syncing vendor payments';
                        case 'campfireSyncImportData':
                            return 'Loading data';
                        case 'campfireSyncPayments':
                            return 'Syncing vendor payments';
                        case 'campfireSyncCardSettlements':
                            return 'Syncing card settlements';
                        case 'campfireSyncTravelSettlements':
                            return 'Syncing travel settlements';
                        case 'digitsSyncTitle':
                            return 'Syncing Digits data';
                        case 'digitsSyncConnection':
                            return 'Initializing connection to Digits';
                        case 'digitsSyncImportData':
                            return 'Loading data';
                        case 'digitsSyncPayments':
                            return 'Syncing vendor payments';
                        case 'digitsSyncCardSettlements':
                            return 'Syncing card settlements';
                        case 'digitsSyncTravelSettlements':
                            return 'Syncing travel settlements';
                        case 'businessCentralSyncTitle':
                            return 'Syncing Dynamics 365 Business Central data';
                        case 'businessCentralSyncConnection':
                            return 'Initializing connection to Dynamics 365 Business Central';
                        case 'businessCentralSyncImportData':
                            return 'Loading data';
                        default: {
                            return `Translation missing for stage: ${stage}`;
                        }
                    }
                },
            },
            preferredExporter: 'Preferred exporter',
            exportPreferredExporterNote: 'The preferred exporter can be any workspace admin.',
            exportPreferredExporterSubNote: 'Once set, the preferred exporter will see reports for export in their account.',
            exportAs: 'Export as',
            exportOutOfPocket: 'Export out-of-pocket expenses as',
            exportCompanyCard: 'Export company card expenses as',
            exportDate: 'Export date',
            defaultVendor: 'Default vendor',
            // fallbackVendorName is the vendor the integration auto-creates when nothing matches. Only integrations
            // that actually create one pass it. The rest get the first sentence alone, because telling a Xero admin
            // their expenses will export as "Credit Card Misc." describes a fallback Xero doesn't have.
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName
                    ? `Expenses that don't auto-match will default to this vendor.`
                    : `Expenses that don't auto-match will default to this vendor. Otherwise, they'll export as ${fallbackVendorName}.`,
            defaultVendorSelectHeader: `Choose a default vendor for expenses that don't match automatically.`,
            defaultAccount: 'Default account',
            autoSync: 'Auto-sync',
            autoSyncDescription: 'Sync NetSuite and Expensify automatically, every day. Export finalized report in realtime',
            createVendors: (integrationName: string) => `Create ${integrationName} vendors`,
            createVendorsDescription: (integrationName: string) => `Allow workspace admins to create new ${integrationName} vendors from Expensify. We'll sync them across right away.`,
            reimbursedReports: 'Sync reimbursed reports',
            cardReconciliation: 'Card reconciliation',
            reconciliationAccount: 'Reconciliation account',
            continuousReconciliation: 'Continuous Reconciliation',
            syncTravelBillingSettlements: 'Sync Consolidated Travel Billing settlements',
            syncTravelBillingSettlementsNoAccountTooltip: 'To unlock, set an account for your exports.',
            syncTravelBillingSettlementsNoAutoSyncTooltip: 'To unlock, enable auto-sync.',
            saveHoursOnReconciliation:
                'Save hours on reconciliation each accounting period by having Expensify continuously reconcile Expensify Card statements and settlements on your behalf.',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink: string, connectionName: string) =>
                `<muted-text-label>In order to enable Continuous Reconciliation, please enable <a href="${accountingAdvancedSettingsLink}">auto-sync</a> for ${connectionName}.</muted-text-label>`,
            continuousReconciliationFeedSelection:
                "<muted-text-label>Continuous Reconciliation is configured per card feed. Select a feed to change which one you're configuring.</muted-text-label>",
            chooseReconciliationAccount: {
                chooseBankAccount: 'Choose the bank account that your Expensify Card payments will be reconciled against.',
                chooseTravelBillingBankAccount: 'Choose the bank account that your Consolidated Travel Billing payments will be reconciled against.',
                settlementAccountReconciliation: (settlementAccountUrl: string, lastFourPAN: string) =>
                    `Make sure this account matches your <a href="${settlementAccountUrl}">Expensify Card settlement account</a> (ending in ${lastFourPAN}) so Continuous Reconciliation works properly.`,
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) =>
                    `Make sure this account matches your Consolidated Travel Billing settlement account (ending in ${lastFourPAN}) so Continuous Reconciliation works properly.`,
            },
        },
        hr: {
            connectionsSubtitle:
                "Connect to your HR system to sync employee data, auto-match reimbursements to the right people, and keep your team's expenses accurate without the manual work.",
            alreadyConnectedTitle: 'Cannot connect to multiple HR platforms',
            alreadyConnectedPrompt: 'You must disconnect your current HR platform before connecting another.',
            connectionDescription: (providerName: string) => `Connect ${providerName} to keep employee approvals in sync with your workspace.`,
            providerApprovalMode: (providerName: string) => `${providerName} approval mode`,
            providerFinalApprover: (providerName: string) => `${providerName} final approver`,
            syncing: 'Syncing employees',
            approvalModeDescription: (providerName: string) => `Members and managers are set up to sync with ${providerName}.`,
            approvalModeDescriptions: {
                basic: 'All users submit to a single person for processing and approval.',
                manager: (providerName: string) => `Employees submit reports to their direct manager configured in ${providerName}.`,
                custom: "I'll manually setup approval workflows in Expensify.",
            },
            syncStageName: (stage: PolicyConnectionSyncStage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return 'Synchronizing Gusto Employees';
                    case 'gustoSyncLoadData':
                        return 'Loading data from Gusto';
                    case 'gustoSyncProvisioning':
                        return 'Provisioning employees in policy';
                    case 'zenefitsSyncTitle':
                        return 'Synchronizing TriNet Employees';
                    case 'zenefitsSyncLoadData':
                        return 'Loading data from TriNet';
                    case 'zenefitsSyncProvisioning':
                        return 'Provisioning employees in policy';
                    case 'jobDone':
                        return 'Waiting for imported data to load';
                    default: {
                        return `Translation missing for stage: ${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 employee',
                    other: (count: number) => `${count} employees`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Connected. ${setupLink ? `<a href="${setupLink}">Complete setup</a>` : 'Complete setup'} to import employees.</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: 'Groups',
                    description: 'Choose the groups of employees you would like to sync with this workspace',
                    staleSelectionError: (providerName: string) => `Some of the groups you selected no longer exist in ${providerName}, so their employees have stopped syncing.`,
                    updateSelectionLink: 'Update your groups.',
                    noGroupsFound: 'No groups found',
                    noGroupsFoundDescription:
                        'There are no groups to select right now. Save with no groups selected to sync all employees, or sync the connection again once new groups exist.',
                    unnamedGroup: (groupID: string) => `Unnamed group (${groupID})`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle:
                "Connect to your recruiting system to sync candidate data, auto-match reimbursements to the right people, and keep your team's expenses accurate without the manual work.",
            alreadyConnectedTitle: 'Cannot connect to multiple ATS platforms',
            alreadyConnectedPrompt: 'You must disconnect your current ATS before connecting another.',
            syncing: 'Syncing candidates',
            syncResults: {
                importedCount: () => ({
                    one: '1 candidate',
                    other: (count: number) => `${count} candidates`,
                }),
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Connected. ${setupLink ? `<a href="${setupLink}">Complete setup</a>` : 'Complete setup'} to import candidates.</muted-text-label>`,
            importSettings: 'Import settings',
            defaultApprover: 'Default approver',
            approverField: `First approver`,
            finalApprover: `Final approver`,
            finalApproverOptional: 'Final approver (optional)',
            approvalModeDescription: (providerName: string) => `Set the approver for new members being imported from ${providerName} to Expensify.`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `their ${fieldNames.slice(0, -1).join(', ')}, or ${lastFieldName}` : `either their ${fieldNames.join(' or their ')}`;
                return `Choose the first approver for your candidates: ${fieldList} assigned in ${providerName}.`;
            },
            approvalModeDescriptions: {
                basic: 'Choose a single approver',
                advanced: `Candidate's recruiter or coordinator becomes their expense approver`,
                custom: 'Manually set approvers in Expensify',
            },
            approverFields: {
                recruiter: 'Recruiter',
                hiringManager: 'Hiring manager',
                recruitingCoordinator: 'Recruiting coordinator',
            },
            filters: {
                description: (providerName: string) => `Select which members get imported from ${providerName}. You can choose from job stages, tags, and offices.`,
                enableJobStagesOrTags: 'Select at least one Job stage or Tag to continue',
                stages: {
                    title: 'Job stage',
                    toggleTitle: 'Job stages',
                    description: 'Choose the job stage of candidates you would like to sync with this workspace',
                    allSelected: 'All job stages',
                },
                tags: {
                    title: 'Tag',
                    toggleTitle: 'Tags',
                    description: 'Choose the tags of candidates you would like to sync with this workspace',
                    allSelected: 'All tags',
                },
                offices: {
                    title: 'Office',
                    toggleTitle: 'Offices',
                    description: 'Choose the offices of candidates you would like to sync with this workspace',
                    allSelected: 'All offices',
                },
            },
        },
        merge: {
            syncNow: 'Sync now',
            disconnect: 'Disconnect',
            disconnectTitle: (providerName: string) => `Disconnect ${providerName}`,
            manageConnection: 'Manage connection',
            manageConnectionTitle: (providerName: string) => `Manage ${providerName} connection`,
            manageConnectionPrompt: (providerName: string) => `You'll sign in to ${providerName} again. Your settings stay the same.`,
            disconnectPrompt: (providerName: string) => `Are you sure you want to disconnect ${providerName}?`,
            lastSync: (relativeDate: string) => `Last synced ${relativeDate}`,
            notSync: 'Not synced',
            syncError: (providerName: string) => `Can't connect to ${providerName}`,
            authenticationError: (providerName: string) => `Can't connect to ${providerName} due to an expired connection.`,
            reconnect: 'Reconnect',
            reconnectLink: 'Reconnect.',
            notSet: 'Not set',
            completeSetup: 'Complete setup',
            approvalMode: 'Approval mode',
            finalApprover: 'Final approver',
            approvalModes: {
                basic: 'Basic approval',
                manager: 'Manager approval',
                advanced: 'Advanced approval',
                custom: 'Custom approval',
            },
            approvalModeWarningTitle: 'Change approval mode?',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Are you sure you would like to change the approval mode for this workspace? Learn more about the different ${providerName}-enabled workflow modes in our <a href="${helpSiteURL}">help site</a>.`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Changing the approval mode will erase all existing approval workflows. Learn more about the different ${providerName}-enabled workflow modes in our <a href="${helpSiteURL}">help site</a>.`,
            approvalModeWarningConfirm: 'Change approval mode',
            syncingModalTitle: 'Your connection is syncing',
            syncingModalDescription: "The first connection can take some time. You'll be notified of any errors.",
            syncLimitReached: {
                title: 'Try again tomorrow',
                prompt: "You've reached your sync limit for the day.",
            },
            syncResults: {
                title: (provider: string) => `${provider} sync complete`,
                successTitle: (provider: string) => `Successfully synced your ${provider} connection!`,
                added: 'Added',
                removed: 'Removed',
                skipped: 'Skipped',
            },
        },
        export: {
            notReadyHeading: 'Not ready to export',
            notReadyDescription: 'Draft or pending expense reports cannot be exported to the accounting system. Please approve or pay these expenses before exporting them.',
        },
        invoices: {
            sendInvoice: 'Send invoice',
            sendFrom: 'Send from',
            invoicingDetails: 'Invoicing details',
            invoicingDetailsDescription: 'This info will appear on your invoices.',
            companyName: 'Company name',
            companyWebsite: 'Company website',
            paymentMethods: {
                personal: 'Personal',
                business: 'Business',
                chooseInvoiceMethod: 'Choose a payment method below:',
                payingAsIndividual: 'Paying as an individual',
                payingAsBusiness: 'Paying as a business',
            },
            invoiceBalance: 'Invoice balance',
            invoiceBalanceSubtitle: "This is your current balance from collecting invoice payments. It'll transfer to your bank account automatically if you've added one.",
            bankAccountsSubtitle: 'Add a bank account to make and receive invoice payments.',
        },
        invite: {
            member: 'Invite member',
            members: 'Invite members',
            invitePeople: 'Invite new members',
            genericFailureMessage: 'An error occurred while inviting the member to the workspace. Please try again.',
            pleaseEnterValidLogin: `Please ensure the email or phone number is valid (e.g. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
            user: 'user',
            users: 'users',
            invited: 'invited',
            removed: 'removed',
            to: 'to',
            from: 'from',
        },
        inviteMessage: {
            confirmDetails: 'Confirm details',
            inviteMessagePrompt: 'Make your invitation extra special by adding a message below!',
            personalMessagePrompt: 'Message',
            genericFailureMessage: 'An error occurred while inviting the member to the workspace. Please try again.',
            inviteNoMembersError: 'Please select at least one member to invite',
            joinRequest: ({user, workspaceName}: {user: string; workspaceName: string}) => `${user} requested to join ${workspaceName}`,
        },
        distanceRates: {
            oopsNotSoFast: 'Oops! Not so fast...',
            workspaceNeeds: 'A workspace needs at least one enabled distance rate.',
            requireMapOrGPSDescription: 'Manual and odometer entry will be disabled.',
            requireMapOrGPSLockedByCommuterExclusions:
                'Exclude commutes needs route data, so map or GPS distance is always required while it\'s on. To change this setting, set Exclude Commutes to "Do not exclude commutes".',
            commuterExclusions: {
                title: 'Exclude commutes',
                summaryDisabled: 'No commute exclusion',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `Exclude ${distance} ${unit} per claim`,
                summaryHomeAndOffice: 'Use home and office locations',
                optionDisabledTitle: 'Do not exclude commute',
                optionDisabledHelp: 'No commute is removed from claims.',
                optionFixedDistanceTitle: 'Remove fixed distance',
                optionFixedDistanceHelp: 'Subtracts the same distance from every claim.',
                optionHomeAndOfficeTitle: 'Exclude usual commute',
                optionHomeAndOfficeHelp: "Subtracts each member's regular commute based on their home, work arrangement, and office.",
                distanceLabel: 'Distance',
                workspaceAddressRequired: {
                    title: 'Not so fast...',
                    promptStart: 'You can’t enable the calculate by home and office setting until you first add an office location in ',
                    linkText: 'Overview',
                    promptEnd: '.',
                    cta: 'Got it',
                },
                errors: {
                    distanceMustBePositive: 'Distance must be a positive whole number.',
                    invalidAddress: 'Please enter a valid address',
                    distanceTooLarge: 'Distance is too large.',
                },
                workArrangement: {
                    title: 'Default work arrangement',
                    officeBasedTitle: 'Office-based',
                    officeBasedHelp: 'Member commutes to an office. Ordinary commutes are excluded from reimbursement.',
                    noRegularWorkplaceTitle: 'Remote or mobile',
                    noRegularWorkplaceHelp: "Member works from home or travels between locations with no regular office, so commute rules don't apply.",
                    startingPrompt: {
                        title: 'Set a typical work arrangement',
                        prompt: 'Choose the arrangement that applies to most current members. You can update members individually or in bulk later.',
                        officeBasedHelp: 'Most members commute to an office. Ordinary commutes are excluded.',
                        noRegularWorkplaceHelp: "Most members work remotely, so home-to-work exclusions usually don't apply.",
                        confirm: 'Apply',
                    },
                },
            },
            distance: 'Distance',
            centrallyManage: 'Centrally manage rates, track in miles or kilometers, and set a default category.',
            emptyRates: {
                title: 'No distance rates yet',
                subtitle: 'Add a rate to reimburse mileage at custom rates.',
            },
            rate: 'Rate',
            addRate: 'Add rate',
            findRate: 'Find rate',
            trackTax: 'Track tax',
            deleteRates: () => ({
                one: 'Delete rate',
                other: 'Delete rates',
            }),
            enableRates: () => ({
                one: 'Enable rate',
                other: 'Enable rates',
            }),
            disableRates: () => ({
                one: 'Disable rate',
                other: 'Disable rates',
            }),
            enableRate: 'Enable rate',
            status: 'Status',
            statusActive: 'Active',
            statusFuture: 'Future',
            statusExpired: 'Expired',
            statusInactive: 'Inactive',
            unit: 'Unit',
            taxFeatureNotEnabledMessage:
                '<muted-text>Taxes must be enabled on the workspace to use this feature. Head over to <a href="#">More features</a> to make that change.</muted-text>',
            ukFuelRateTaxError: 'Please add a 20% tax rate to track tax on the UK Advisory Fuel Rates.',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) =>
                `Please add a 20% tax rate in ${integrationName} to track tax on the UK Advisory Fuel Rates.`,
            deleteDistanceRate: 'Delete distance rate',
            areYouSureDelete: () => ({
                one: 'Are you sure you want to delete this rate?',
                other: 'Are you sure you want to delete these rates?',
            }),
            areYouSureDeleteGovernmentRate: () => ({
                one: 'Deleting this rate will turn off auto-update for government rates. Are you sure?',
                other: 'Deleting these rates will turn off auto-update for government rates. Are you sure?',
            }),
            amountPerUnit: (unit: string) => `Amount per ${unit}`,
            startDate: 'Start date',
            endDate: 'End date',
            autoGeneratedRateTooltip: 'This rate is auto-generated.',
            taxReclaimableOnAmount: (amount: string) => `Tax reclaimable on ${amount}`,
            automaticRates: 'Automatic rates',
            autoUpdateGovernmentRate: 'Auto-update government rate',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) => `Automatically create new rates when ${countryPhrase} publishes new guidance. Doesn't modify existing rates.`,
            governmentRateCountries: {
                US: 'the United States',
                CA: 'Canada',
                GB: 'Great Britain',
                AU: 'Australia',
                AT: 'Austria',
                BE: 'Belgium',
                FI: 'Finland',
                DE: 'Germany',
                NL: 'the Netherlands',
                PT: 'Portugal',
                ES: 'Spain',
                NO: 'Norway',
                SE: 'Sweden',
                ZA: 'South Africa',
                CH: 'Switzerland',
                DK: 'Denmark',
                PL: 'Poland',
            },
            governmentRateCountryGeneric: 'your country',
            governmentRateSourceCountry: 'Distance rates source country',
            governmentRateCountrySelectionPrompt: 'To continue using the auto-update government distance rates feature, please confirm which country you want to use going forward.',
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `Heads up! Changing the workspace currency to ${currency} will start using the government mileage rates ${countryPhrase} publishes instead. Are you sure you want to proceed?`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>Based on default currency set in <a href="#">Workspace &gt; Overview</a></muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>Set in <a href="#">Distance rates &gt; Settings</a></muted-text-label>',
                whichCountry: 'Which country is this rate for?',
                otherCountry: 'Other country',
                whatKindOfRate: 'What kind of rate?',
                government: 'Government',
                custom: 'Custom',
                matchesAuthority: (authority: string) => `Matches ${authority} and updates automatically when it changes.`,
                alreadyHasGovernmentRate: 'This workspace already has a government rate.',
                governmentRateAuthorities: {
                    US: 'the IRS',
                    CA: 'the CRA',
                    GB: 'HMRC',
                    AU: 'the ATO',
                    NO: 'the state rate',
                    SE: 'Skatteverket',
                    ZA: 'SARS',
                    CH: 'the ESTV',
                    DK: 'Skattestyrelsen',
                    PL: 'the Polish Ministry of Infrastructure',
                    AT: 'the BMF',
                    BE: 'FPS BOSA',
                    FI: 'Vero',
                    DE: 'the BMF',
                    NL: 'the Belastingdienst',
                    PT: 'the AT',
                    ES: 'the AEAT',
                },
                noGovernmentRateNotes: {
                    FR: 'France’s barème varies by fiscal horsepower and annual distance, with a formula above 5,000 km.',
                    IT: 'Italy’s ACI rates are looked up per make, model and fuel type.',
                    GR: 'Greece has no government rate for private employers.',
                    BG: 'Bulgaria reimburses fuel at the car’s consumption norm, not a per-km rate.',
                    SK: 'Slovakia pays a flat amount plus fuel, which doesn’t fit one per-km rate.',
                    CZ: 'Czechia pays a flat amount plus fuel, which doesn’t fit one per-km rate.',
                    HU: 'Hungary pays a flat amount plus fuel at monthly official prices, which doesn’t fit one per-km rate.',
                    RO: 'Romania reimburses fuel at a consumption norm, not a per-km rate.',
                    SG: 'Singapore has no government rate. Employers set their own.',
                    HK: 'Hong Kong has no government rate. Employers set their own.',
                },
                noGovernmentRateForOtherCountry: 'There’s no government rate for this country yet.',
                noGovernmentRateForCountry: (country: string) => `There’s no government rate for ${country} yet.`,
                // @context Summary line on the Add distance rate page, for example “Kilometers, paid in EUR”. unit is the distance unit and currency is a currency code. “Paid” describes how the rate is paid out, not a payment that already happened.
                unitPaidIn: (unit: string, currency: string) => `${unit}, paid in ${currency}`,
                governmentRateNotes: {
                    AU: 'Tax-free up to 5,000 km a year. Above that, PAYG is withheld on the excess',
                    AT: 'Tax-free up to 30,000 km a year. Above that, the allowance is taxable',
                    NL: 'One rate covers every transport type, including bicycle and walking',
                    NO: 'Tax-free up to NOK 3.50 per km. The rest is taxable salary',
                    DK: 'Tax-free up to 20,000 km a year. Above that, a lower tax-free rate applies',
                    PL: 'The maximum for cars with engines over 900 cm³. Smaller engines have a lower maximum',
                },
                // @context Note about Belgium’s government mileage rate. date is the date the current rate started. “Rate” means a mileage reimbursement rate, not an interest rate.
                governmentRateIndexedQuarterly: (date: string) => `Indexed every quarter. This is the rate from ${date}`,
                governmentRatePerSwedishMil: (amount: string) => `Skatteverket publishes per Swedish mil (10 km): ${amount} per mil for a car`,
                tax: 'Tax',
                reclaimVATOnFuel: 'Reclaim VAT on fuel',
                fuelType: 'Fuel type',
                taxOnlyReclaimableOnFuel: 'Tax is only reclaimable on fuel',
                savingTurnsOnTaxes: 'Saving turns on taxes for this workspace and adds a Standard VAT (20%) tax rate.',
                savingTurnsOnTaxesOnly: 'Saving turns on taxes for this workspace.',
                savingAddsUKFuelVATTaxRate: 'Saving adds a Standard VAT (20%) tax rate.',
                savingTurnsOffTrackTax: 'Saving turns off Track tax for all distance rates in this workspace.',
                // @context Note on the Add distance rate page when the workspace imports its tax rates from an accounting integration that has no 20% VAT rate. integrationName is the integration, for example Xero.
                addTaxRateInIntegration: (integrationName: string) => `Add a 20% tax rate in ${integrationName} to reclaim VAT. We’ll link it to these rates automatically.`,
            },
            errors: {
                rateNameRequired: 'Rate name is required',
                existingRateName: 'A distance rate with this name already exists',
                nameRequired: 'Name is required.',
                amountRequired: 'Amount is required.',
                startDateMustBeBeforeEndDate: 'Start date must be before end date',
                taxReclaimableRequired: 'Tax reclaimable on is required.',
                // @context Error on the Add distance rate page. rate is the rate’s amount per mile or kilometer, for example £0.20.
                taxReclaimableMoreThanRate: (rate: string) => `Tax reclaimable on can’t be more than the rate (${rate}).`,
            },
        },
        editor: {
            descriptionInputLabel: 'Description',
            nameInputLabel: 'Name',
            typeInputLabel: 'Type',
            initialValueInputLabel: 'Initial value',
            nameInputHelpText: "This is the name you'll see on your workspace.",
            nameIsRequiredError: "You'll need to give your workspace a name",
            currencyInputLabel: 'Default currency',
            currencyInputHelpText: 'All expenses on this workspace will be converted to this currency.',
            timezoneInputLabel: 'Timezone',
            timezoneInputHelpText: 'Your timezone is used for automatic report submission',
            timezoneErrorMessage: "Timezone couldn't be changed. Please try again or contact support.",
            directReimbursementCurrencyTitle: 'Currency not available with direct reimbursement',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `This workspace reimburses members directly through Expensify, which isn't available in ${currency}. To use ${currency}, go to Workflows and turn Payments off and back on, so payments are made outside Expensify.`,
            goToWorkflows: 'Go to workflows',
            currencyInputDisabledText: (currency: string) => `The default currency can't be changed because this workspace is linked to a ${currency} bank account.`,
            save: 'Save',
            genericFailureMessage: 'An error occurred while updating the workspace. Please try again.',
            avatarUploadFailureMessage: 'An error occurred uploading the avatar. Please try again.',
            addressContext: 'A Workspace Address is required to enable Expensify Travel. Please enter an address associated with your business.',
            policy: 'Expense policy',
        },
        officeLocations: {
            title: 'Office locations',
            subtitle: 'Add office locations to assign to members for things like distance tracking.',
            addOfficeLocation: 'Add office location',
            editOfficeLocation: 'Edit office location',
            locationName: 'Location name',
            locationNameHint: 'Choose a location nickname if you are adding multiple office locations',
            defaultName: ({officeNumber}: {officeNumber: number}) => `Office location ${officeNumber}`,
            setAsPrimary: 'Set as primary',
            primary: 'Primary',
            deleteOfficeLocation: 'Delete office location?',
            deleteOfficeLocationConfirmation: 'Do you really want to delete this office location? Members will be reassigned to the primary office.',
            existingOfficeLocationError: 'An office location with this name already exists',
            setCompanyAddressAsPrimaryConfirmation: 'Set the company address as primary office?',
        },
        bankAccount: {
            continueWithSetup: 'Continue setup',
            youAreAlmostDone: "You're almost done setting up your bank account, which will let you issue corporate cards, reimburse expenses, collect invoices, and pay bills.",
            streamlinePayments: 'Streamline payments',
            connectBankAccountNote: "Note: Personal bank accounts can't be used for payments on workspaces.",
            oneMoreThing: 'One more thing!',
            allSet: "You're all set!",
            accountDescriptionWithCards: 'This bank account will be used to issue corporate cards, reimburse expenses, collect invoices, and pay bills.',
            letsFinishInChat: "Let's finish in chat!",
            finishInChat: 'Finish in chat',
            almostDone: 'Almost done!',
            disconnectBankAccount: 'Disconnect bank account',
            startOver: 'Start over',
            updateDetails: 'Update details',
            yesDisconnectMyBankAccount: 'Yes, disconnect my bank account',
            yesStartOver: 'Yes, start over',
            disconnectYourBankAccount: (bankName: string) => `Disconnect your <strong>${bankName}</strong> bank account. Any outstanding transactions for this account will still complete.`,
            clearProgress: "Starting over will clear the progress you've made so far.",
            areYouSure: 'Are you sure?',
            workspaceCurrency: 'Workspace currency',
            updateCurrencyPrompt: 'It looks like your workspace is currently set to a different currency than USD. Please click the button below to update your currency to USD now.',
            euUkUpdateCurrencyForExpensifyCard:
                'The Expensify Card is available to issue in USD, GBP, and EUR. Please update this workspace to a supported currency or use a different workspace.',
            updateCurrencyForExpensifyCardTitle: 'Get the Expensify Card',
            updateToUSD: 'Update to USD',
            updateWorkspaceCurrency: 'Update workspace currency',
            workspaceCurrencyNotSupported: 'Workspace currency not supported',
            notAllowedToAddBankAccount: 'Your workspace is set to an unsupported currency. Contact a workspace admin with permission to change it.',
            yourWorkspace: `Your workspace is set to an unsupported currency. View the <a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">list of supported currencies</a>.`,
            chooseAnExisting: 'Choose an existing bank account to pay expenses or add a new one.',
            changeBankAccount: 'Change bank account',
        },
        changeOwner: {
            changeOwnerPageTitle: 'Transfer owner',
            addPaymentCardTitle: 'Enter your payment card to transfer ownership',
            addPaymentCardButtonText: 'Accept terms & add payment card',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>Read and accept <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">terms</a> & <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">privacy</a> policy to add your card.</muted-text-micro>`,
            addPaymentCardPciCompliant: 'PCI-DSS compliant',
            addPaymentCardBankLevelEncrypt: 'Bank level encryption',
            addPaymentCardRedundant: 'Redundant infrastructure',
            addPaymentCardLearnMore: `<muted-text>Learn more about our <a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">security</a>.</muted-text>`,
            amountOwedTitle: 'Outstanding balance',
            amountOwedButtonText: 'OK',
            amountOwedText: 'This account has an outstanding balance from a previous month.\n\nDo you want to clear the balance and take over billing of this workspace?',
            ownerOwesAmountTitle: 'Outstanding balance',
            ownerOwesAmountButtonText: 'Transfer balance',
            ownerOwesAmountText: (email: string, amount: string) =>
                `The account owning this workspace (${email}) has an outstanding balance from a previous month.\n\nDo you want to transfer this amount (${amount}) in order to take over billing for this workspace? Your payment card will be charged immediately.`,
            subscriptionTitle: 'Take over annual subscription',
            subscriptionButtonText: 'Transfer subscription',
            subscriptionText: (usersCount: number, finalCount: number) =>
                `Taking over this workspace will merge its annual subscription with your current subscription. This will increase your subscription size by ${usersCount} members making your new subscription size ${finalCount}. Would you like to continue?`,
            duplicateSubscriptionTitle: 'Duplicate subscription alert',
            duplicateSubscriptionButtonText: 'Continue',
            duplicateSubscriptionText: (email: string, workspaceName: string) =>
                `It looks like you may be trying to take over billing for ${email}'s workspaces, but to do that, you need to be an admin on all their workspaces first.\n\nClick "Continue" if you only want to take over billing for the workspace ${workspaceName}.\n\nIf you want to take over billing for their entire subscription, please have them add you as an admin to all their workspaces first before taking over billing.`,
            takeOverAllWorkspacesTitle: 'Take over workspaces',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} owns 1 workspace where you're an admin. Do you want to take it over?`,
                other: (count: number) => `${ownerName} owns ${count} workspaces where you're an admin. Do you want to take over all of them, or just this one?`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `Taking over all of them will merge their annual subscription with yours. This will increase your subscription size by 1 member making your new subscription size ${finalCount}.`,
                other: (count: number) =>
                    `Taking over all of them will merge their annual subscription with yours. This will increase your subscription size by ${count} members making your new subscription size ${finalCount}.`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: 'Yes, take it over',
                other: (count: number) => `Yes, all ${count}`,
            }),
            takeOverThisWorkspaceButtonText: 'No, just this one',
            hasFailedSettlementsTitle: 'Cannot transfer ownership',
            hasFailedSettlementsButtonText: 'Got it',
            hasFailedSettlementsText: (email: string) =>
                `You can't take over billing because ${email} has an overdue expensify Expensify Card settlement. Please ask them to reach out to concierge@expensify.com to resolve the issue. Then, you can take over billing for this workspace.`,
            failedToClearBalanceTitle: 'Failed to clear balance',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: 'We were unable to clear the balance. Please try again later.',
            successTitle: 'Woohoo! All set.',
            successDescription: "You're now the owner of this workspace.",
            successAllWorkspacesDescription: () => ({
                one: "You'll be the owner of this workspace in a few minutes.",
                other: (count: number) => `You'll be the owner of all ${count} workspaces in a few minutes.`,
            }),
            errorTitle: 'Oops! Not so fast...',
            errorDescription: `<muted-text><centered-text>There was a problem transferring ownership of this workspace. Try again, or <concierge-link>reach out to Concierge</concierge-link> for help.</centered-text></muted-text>`,
        },
        exportAgainModal: {
            title: 'Careful!',
            description: ({reportName, connectionName, connectionNameFriendly}: ExportAgainModalDescriptionParams) =>
                `The following reports have already been exported to ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}. Are you sure you want to export them again?\n\n${reportName}`,
            confirmText: 'Yes, export again',
            cancelText: 'Cancel',
        },
        exportDifferentCompaniesModal: {
            title: 'Careful!',
            description: (connectionName: ConnectionName, connectionNameFriendly?: string) =>
                `The selected reports are connected to different ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} companies, so they can't be exported together. Select reports connected to the same company and try again.`,
            confirmText: 'Got it',
        },
        exportPartialModal: {
            title: (exportableCount: number, selectedCount: number, integration: ConnectionName, connectionNameFriendly?: string) =>
                `Export ${exportableCount}/${selectedCount} reports to ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]}?`,
            description: (integration: ConnectionName, hasReportsOnOtherIntegrations: boolean, hasIneligibleReports: boolean, connectionNameFriendly?: string) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`Only reports connected to ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} will be exported.`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`Only reports that are eligible to export will be exported.`);
                }
                return `${reasons.join('\n\n')}\n\nThe following reports will be exported:`;
            },
            confirmText: () => ({
                one: `Export 1 report`,
                other: (count: number) => `Export ${count} reports`,
            }),
            cancelText: 'Cancel',
        },
        upgrade: {
            reportFields: {
                title: 'Report fields',
                description: `Report fields let you specify header-level details, distinct from tags that pertain to expenses on individual line items. These details can encompass specific project names, business trip information, locations, and more.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Report fields are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            invoiceFields: {
                title: 'Invoice fields',
                description: `Invoice fields let you include extra invoice-level details on invoices.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Invoice fields are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + NetSuite integration. Gain in-depth, realtime financial insights with native and custom segment support, including project and customer mapping.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our NetSuite integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + Sage Intacct integration. Gain in-depth, real-time financial insights with user-defined dimensions, as well as expense coding by department, class, location, customer, and project (job).`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our Sage Intacct integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + QuickBooks Desktop integration. Gain ultimate efficiency with a realtime, two-way connection and expense coding by class, item, customer, and project.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our QuickBooks Desktop integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `Connect Intuit Enterprise Suite to Expensify to automatically sync your accounting data and reduce manual entries.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our Intuit Enterprise Suite integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + Certinia integration. Align expense coding dimensions and tax sync with your Certinia setup for clearer financial visibility.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our Certinia integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + Rillet integration. Align expense coding dimensions and tax sync with your Rillet setup for clearer financial visibility.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our Rillet integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + DualEntry integration. Align expense coding dimensions and tax sync with your DualEntry setup for clearer financial visibility.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our DualEntry integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + Campfire integration. Align expense coding dimensions and tax sync with your Campfire setup for clearer financial visibility.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our Campfire integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + Digits integration. Align expense coding dimensions with your Digits setup for clearer financial visibility.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our Digits integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `Enjoy automated syncing and reduce manual entries with the Expensify + Dynamics 365 Business Central integration. Align expense coding dimensions and tax sync with your Dynamics 365 Business Central setup for clearer financial visibility.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Our Dynamics 365 Business Central integration is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: 'Advanced Approvals',
                description: `If you want to add more layers of approval to the mix – or just make sure the largest expenses get another set of eyes – we’ve got you covered. Advanced approvals help you put the right checks in place at every level so you keep your team’s spend under control.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Advanced approvals are only available on the Control plan, which starts at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            approvalSubmit: {
                title: 'Approvals',
                description: 'Centrally configure who all members submit to by enabling approvals.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Approvals are available on the Collect and Control plans, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: 'Approve reports',
                description:
                    'Review, approve, and keep spending on track in one place. Approval Workflows help you control costs, enforce company policies, and reimburse your employees faster.',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>Approval Workflows are only available on the Collect plan, starting at <strong>${formattedPrice}</strong> per active member per month.</muted-text>`,
            },
            categories: {
                title: 'Categories',
                description: 'Categories allow you to track and organize spend. Use our default categories or add your own.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Categories are available on the Collect plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            glCodes: {
                title: 'GL codes',
                description: `Add GL codes to your categories and tags for easy export of expenses to your accounting and payroll systems.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>GL codes are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: 'GL & Payroll codes',
                description: `Add GL & Payroll codes to your categories for easy export of expenses to your accounting and payroll systems.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>GL & Payroll codes are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            taxCodes: {
                title: 'Tax codes',
                description: `Add tax codes to your taxes for easy export of expenses to your accounting and payroll systems.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Tax codes are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            companyCards: {
                title: 'Unlimited Company cards',
                description: `Need to add more card feeds? Unlock unlimited company cards to sync transactions from all major card issuers.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>This is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            companyCardSubmit: {
                title: 'Company cards',
                description: `Bring your own company card to Expensify to get automatic import, automatic categorization, customizable rule support, and integrated reconciliation.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Company card import is available on the Collect and Control plans, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            rules: {
                title: 'Rules',
                description: `Rules run in the background and keep your spend under control so you don't have to sweat the small stuff.\n\nRequire expense details like receipts and descriptions, set limits and defaults, and automate approvals and payments – all in one place.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Rules are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Unlimited access to rules is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: 'Auto-update government rates',
                description: 'If you want Expensify to keep your mileage rates current whenever your government publishes new guidance, this feature is for you.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Auto-updating government rates is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            publicReceiptVisibility: {
                title: 'Public receipt visibility',
                description: 'If you want to make your receipt links accessible to anyone, such as a client or external accountant, this feature is for you.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Public receipt visibility is only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            perDiem: {
                title: 'Per diem',
                description:
                    'Per diem is a great way to keep your daily costs compliant and predictable whenever your employees travel. Enjoy features like custom rates, default categories, and more granular details like destinations and subrates.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Per diem are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            hr: {
                title: 'HR integrations',
                description:
                    'Connect your HR provider to automatically sync employees and manage approval workflows. Keep your team roster and reporting structure up to date without manual work.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>HR integrations are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: 'Recruiting integrations',
                description:
                    "Connect to your recruiting system to sync candidate data, auto-match reimbursements to the right people, and keep your team's expenses accurate without the manual work.",
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Recruiting integrations are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            travel: {
                title: 'Travel',
                description: 'Expensify Travel is a new corporate travel booking and management platform that allows members to book accommodations, flights, transportation, and more.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Travel is available on the Collect plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Expensify Travel',
                description: 'Book discounted flights, hotels, cars, and trains globally from within Expensify, with duty of care reporting and integrated expense management.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Expensify Travel is available on the Collect and Control plans, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            reports: {
                title: 'Reports',
                description: 'Reports allow you to group expenses for easier tracking and organization.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Reports are available on the Collect plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            multiLevelTags: {
                title: 'Multi-level tags',
                description:
                    'Multi-Level Tags help you track expenses with greater precision. Assign multiple tags to each line item—such as department, client, or cost center—to capture the full context of every expense. This enables more detailed reporting, approval workflows, and accounting exports.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Multi-level tags are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            distanceRates: {
                title: 'Distance rates',
                description: 'Create and manage your own rates, track in miles or kilometers, and set default categories for distance expenses.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Distance rates are available on the Collect plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            controlPolicyRoles: {
                title: 'Control policy roles',
                description: 'Grant members specific access by assigning roles like Auditor or Card Admin.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Specialized workspace roles are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: 'Multiple approval levels',
                description: 'Multiple approval levels is a workflow tool for companies that require more than one person to approve a report before it can be reimbursed.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Multiple approval levels are only available on the Control plan, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            roles: {
                title: 'Roles',
                description: 'Assign different roles to different members to increase or decrease visibility and control as appropriate.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Roles are available on the Collect and Control plans, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            payments: {
                title: 'Payments',
                description: 'Reimburse employees directly from your business bank account.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Payments are available on the Collect and Control plans, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            accounting: {
                title: 'Accounting',
                description:
                    'Sync categories, tags, tax rates, and more from your accounting system to Expensify, as well as export expense reports and card transactions – no typing (or typos) involved!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Accounting is available on the Collect and Control plans, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Expensify Card',
                description:
                    'Issue company cards (including virtual cards) directly from your own bank account to get realtime spend control with an unbreakable connection, and up to 2% cashback!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>The Expensify Card is available on the Collect and Control plans, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
                upgradeButton: 'Upgrade and enable',
            },
            invoicing: {
                title: 'Invoicing',
                description: 'Create, send, and track professional invoices, all inside Expensify. Get paid faster with integrated payments and real-time visibility.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Invoicing is available on the Collect and Control plans, starting at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`}</muted-text>`,
            },
            pricing: {
                perActiveMember: 'per active member per month.',
                perMember: 'per member per month.',
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">Learn more</a> about our plans and pricing.</muted-text>`,
            upgradeToUnlock: 'Unlock this feature',
            unlockFeatures: 'Unlock these features!',
            completed: {
                headline: `You've upgraded your workspace!`,
                successMessage: (policyName: string, planName: string, subscriptionLink: string) =>
                    `<centered-text>You've successfully upgraded ${policyName} to the ${planName} plan! <a href="${subscriptionLink}">View your subscription</a> for more details.</centered-text>`,
                categorizeMessage: `You've successfully upgraded to the Collect plan. Now you can categorize your expenses!`,
                travelMessage: `You've successfully upgraded to the Collect plan. Now you can start booking and managing travel!`,
                distanceRateMessage: `You've successfully upgraded to the Collect plan. Now you can change the distance rate!`,
                gotIt: 'Got it, thanks',
                createdWorkspace: `You've created a workspace!`,
            },
            commonFeatures: {
                title: 'Upgrade to the Control plan',
                collect: {
                    title: 'Upgrade to the Collect plan',
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>The Collect plan starts at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`} <a href="${learnMoreMethodsRoute}">Learn more</a> about our plans and pricing.</muted-text>`,
                    note: 'Unlock essential features to run your business, including:',
                },
                note: 'Unlock our most powerful features, including:',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>The Control plan starts at <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `per member per month.` : `per active member per month.`} <a href="${learnMoreMethodsRoute}">Learn more</a> about our plans and pricing.</muted-text>`,
                    benefit1: 'Advanced accounting connections (NetSuite, Sage Intacct, and more)',
                    benefit2: 'Smart expense rules',
                    benefit3: 'Multi-level approval workflows',
                    benefit4: 'Enhanced security controls',
                    toUpgrade: 'To upgrade, click',
                    selectWorkspace: 'select a workspace, and change the plan type to',
                },
                upgradeWorkspaceWarning: `Can't upgrade workspace`,
                createWorkspaceWarning: `Can't create workspace`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt: 'Your company has restricted workspace creation. Please reach out to an admin for help.',
            },
        },
        downgrade: {
            commonFeatures: {
                title: 'Downgrade to Collect',
                note: "You'll lose access to the following features",
                noteAndMore: 'and more:',
                benefits: {
                    important: 'IMPORTANT: ',
                    confirm: 'You\'ll need to change the "Plan type" of every workspace to "Collect" in order to secure the Collect rate.',
                    benefit1Label: 'ERP integrations',
                    benefit1: 'NetSuite, Sage Intacct, QuickBooks Desktop, Oracle, Microsoft Dynamics, Certinia',
                    benefit2Label: 'HR integrations',
                    benefit2: 'Gusto, TriNet, Workday',
                    benefit3Label: 'Security',
                    benefit3: 'SSO/SAML',
                    benefit4Label: 'Advanced',
                    benefit4: 'Smart expense rules, per diems, multi-level approvals, custom reporting, and budgeting',
                    headsUp: 'Heads up!',
                    multiWorkspaceNote: 'You’ll need to downgrade all your workspaces before your first monthly payment to begin a subscription at the Collect rate. Click',
                    selectStep: '> select each workspace > change the plan type to',
                },
            },
            completed: {
                headline: 'Your workspace has been downgraded',
                description: 'You have other workspaces on the Control plan. To be billed at the Collect rate, you must downgrade all workspaces.',
                gotIt: 'Got it, thanks',
            },
        },
        payAndDowngrade: {
            title: 'Pay & downgrade',
            payAndCloseAccount: 'Pay & close account',
            headline: 'Your final payment',
            description1: (formattedAmount: string) => `Your final bill for this subscription will be <strong>${formattedAmount}</strong>`,
            description2: (date: string) => `See your breakdown below for ${date}:`,
            subscription:
                'Heads up! This action will end your Expensify subscription, delete this workspace, and remove all workspace members. If you want to keep this workspace and only remove yourself, have another admin take over billing first.',
            genericFailureMessage: 'An error occurred while paying your bill. Please try again.',
        },
        restrictedAction: {
            restricted: 'Restricted',
            actionsAreCurrentlyRestricted: (workspaceName: string) => `Actions on the ${workspaceName} workspace are currently restricted`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName: string) =>
                `Workspace owner, ${workspaceOwnerName} will need to add or update the payment card on file to unlock new workspace activity.`,
            youWillNeedToAddOrUpdatePaymentCard: "You'll need to add or update the payment card on file to unlock new workspace activity.",
            addPaymentCardToUnlock: 'Add a payment card to unlock!',
            addPaymentCardToContinueUsingWorkspace: 'Add a payment card to continue using this workspace',
            pleaseReachOutToYourWorkspaceAdmin: 'Please reach out to your workspace admin for any questions.',
            chatWithYourAdmin: 'Chat with your admin',
            chatInAdmins: 'Chat in #admins',
            addPaymentCard: 'Add payment card',
            goToSubscription: 'Go to Subscription',
        },
        rules: {
            tabs: {
                general: 'General',
                cardRestrictions: 'Card restrictions',
                expenseDefaults: 'Expense defaults',
                requireFields: 'Field requirements',
                flagForReview: 'Flag for review',
                agents: 'Agents',
            },
            bulkActions: {
                deleteMultiple: () => ({
                    one: 'Delete rule',
                    other: 'Delete rules',
                }),
                deleteMultipleConfirmation: () => ({
                    one: 'Are you sure you want to delete this rule?',
                    other: 'Are you sure you want to delete these rules?',
                }),
            },
            generalTab: {
                title: 'Basic rules',
                subtitle: 'Common rules to control spend',
                expensesOlderThan: 'Flag expenses older than',
                expensesAboveAmount: 'Flag expenses above amount',
                flagReceiptLineItems: 'Flag receipt line items',
                receiptRequirements: 'Require receipts',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `Regular above ${regularAmount}, itemized above ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `Regular above ${regularAmount}, don't require itemized`;
                    }
                    if (itemizedAmount) {
                        return `Don't require regular, itemized above ${itemizedAmount}`;
                    }
                    return "Don't require receipts";
                },
                requireFieldsForAllExpenses: 'Require fields for all expenses',
                cashExpenses: 'Cash expenses',
                cashExpensesReimbursableByDefault: 'Reimbursable by default',
                cashExpensesNonReimbursableByDefault: 'Non-reimbursable by default',
                cashExpensesAlwaysReimbursable: 'Always reimbursable',
                cashExpensesAlwaysNonReimbursable: 'Always non-reimbursable',
                billableExpenses: 'Billable expenses',
                billableExpensesBillable: 'Cash and credit card billable',
                billableExpensesNonBillable: 'Cash and credit card non-billable',
            },
            requireReceipts: {
                title: 'Require receipts',
                description: 'Require receipts when spend exceeds this amount, unless overridden by a category rule.',
                requireReceipt: 'Require receipt',
                requireItemizedReceipt: 'Require itemized receipt',
                requireAboveAmount: 'Require above amount',
                emptyAmountError: 'Enter a valid amount before saving',
                receiptAmountGreaterThanItemizedError: "The require receipt amount can't be greater than the require itemized receipt amount.",
                saveRule: 'Save rule',
            },
            requireFields: {
                title: 'Require fields for all expenses',
                category: 'Category',
                tag: 'Tag',
                save: 'Save rule',
            },
            individualExpenseRules: {
                title: 'Expenses',
                subtitle: (categoriesPageLink: string, tagsPageLink: string) =>
                    `<muted-text>Set spend controls and defaults for individual expenses. You can also create rules for <a href="${categoriesPageLink}">categories</a> and <a href="${tagsPageLink}">tags</a>.</muted-text>`,
                receiptRequiredAmount: 'Receipt required amount',
                receiptRequiredAmountDescription: 'Require receipts when spend exceeds this amount, unless overridden by a category rule.',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `Amount can't be greater than the itemized receipt required amount (${amount})`,
                itemizedReceiptRequiredAmount: 'Itemized receipt required amount',
                itemizedReceiptRequiredAmountDescription: 'Require itemized receipts when spend exceeds this amount, unless overridden by a category rule.',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `Amount can't be lower than the amount required for regular receipts (${amount})`,
                maxExpenseAmount: 'Max expense amount',
                maxExpenseAmountDescription: 'Flag spend that exceeds this amount, unless overridden by a category rule.',
                maxAge: 'Max age',
                maxExpenseAge: 'Max expense age',
                maxExpenseAgeDescription: 'Flag spend older than a specific number of days.',
                maxExpenseAgeDays: () => ({
                    one: '1 day',
                    other: (count: number) => `${count} days`,
                }),
                cashExpenseDefault: 'Cash expense default',
                cashExpenseDefaultDescription:
                    'Choose how cash expenses should be created. An expense is considered a cash expense if it is not an imported company card transaction. This includes manually created expenses, receipts, per diem, distance, and time expenses.',
                reimbursableDefault: 'Reimbursable',
                reimbursableDefaultDescription: 'Expenses are most often paid back to employees',
                nonReimbursableDefault: 'Non-reimbursable',
                nonReimbursableDefaultDescription: 'Expenses are occasionally paid back to employees',
                alwaysReimbursable: 'Always reimbursable',
                alwaysReimbursableDescription: 'Expenses are always paid back to employees',
                alwaysNonReimbursable: 'Always non-reimbursable',
                alwaysNonReimbursableDescription: 'Expenses are never paid back to employees',
                billableDefaultDescription: 'Choose whether cash and credit card expenses should be billable by default.',
                billable: 'Billable',
                billableDescription: 'Expenses are most often re-billed to clients',
                nonBillable: 'Non-billable',
                nonBillableDescription: 'Expenses are occasionally re-billed to clients',
                eReceipts: 'eReceipts',
                eReceiptsHint: `eReceipts are auto-created [for most USD credit transactions](${CONST.DEEP_DIVE_ERECEIPTS}).`,
                attendeeTracking: 'Attendee tracking',
                attendeeTrackingHint: 'Track the per-person cost for every expense.',
                publicReceiptVisibility: 'Public receipt visibility',
                publicReceiptVisibilityHintEnabled: 'Receipts are viewable by anyone with the URL. Access to the report with the receipt is not required.',
                publicReceiptVisibilityHintDisabled: 'Receipts are only viewable by Expensify members with access to the report containing the receipt.',
                prohibitedDefaultDescription: 'Flag receipts with these line items for manual review.',
                prohibitedExpenses: 'Prohibited expenses',
                alcohol: 'Alcohol',
                hotelIncidentals: 'Hotel incidentals',
                gambling: 'Gambling',
                tobacco: 'Tobacco',
                adultEntertainment: 'Adult entertainment',
                giftCard: 'Gift card purchases',
                handwrittenReceipt: 'Handwritten receipts',
                requireCompanyCard: 'Require company cards for all purchases',
                requireCompanyCardDescription: 'Flag all cash spend, including mileage and per-diem expenses.',
                requireCompanyCardDisabledTooltip: 'Enable Company cards (under More features) to unlock.',
                enableTagsToUnlockTitle: 'Enable tags?',
                enableTagsToUnlockPrompt: 'Enable Tags (under More features) to unlock.',
                enableTagsPrompt: 'Are you sure you want to enable tags? You can require them for all expenses once you have at least one tag.',
                noTagsToRequirePrompt: "You don't have any tags. Please create a tag.",
                enableCategoriesToUnlockTitle: 'Enable categories?',
                enableCategoriesToUnlockPrompt: 'Enable Categories (under More features) to unlock.',
                enableCategoriesAndRequirePrompt: 'Are you sure you want to enable categories and require them for all expenses?',
                noCategoriesToRequirePrompt: "You don't have any categories. Please create a category.",
            },
            expenseReportRules: {
                title: 'Advanced',
                subtitle: 'Automate expense report compliance, approvals, and payment.',
                preventSelfApprovalsTitle: 'Prevent self-approvals',
                preventSelfApprovalsSubtitle: 'Prevent workspace members from approving their own expense reports.',
                preventPayoutNonReimbursableReportsTitle: 'Prevent marking non-reimbursable reports as paid',
                preventPayoutNonReimbursableReportsSubtitle: "Don't allow admins to mark non-reimbursable reports as paid.",
                preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle: (paymentsLink: string) =>
                    `To use this feature, turn on [payments](${paymentsLink}). While payments are off, you can’t mark reports as paid.`,
                autoApproveCompliantReportsTitle: 'Auto-approve compliant reports',
                autoApproveCompliantReportsSubtitle: 'Configure which expense reports are eligible for auto-approval.',
                autoApproveReportsUnderTitle: 'Auto-approve reports with all expenses under',
                autoApproveReportsUnderDescription: 'Fully compliant expense reports where all expenses are under this amount will be automatically approved.',
                randomReportAuditTitle: 'Random report audit',
                randomReportAuditDescription: 'Require that some reports be manually approved, even if eligible for auto-approval.',
                autoPayApprovedReportsTitle: 'Auto-pay approved reports',
                autoPayApprovedReportsSubtitle: 'Configure which expense reports are eligible for auto-pay.',
                autoPayApprovedReportsLockedSubtitle: 'Go to more features and enable workflows, then add payments to unlock this feature.',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink: string) => `Auto-pay is only available on the Control plan. [Upgrade](${upgradeLink}) to unlock this feature.`,
                autoPayReportsUnderTitle: 'Auto-pay reports less than',
                autoPayReportsUnderDescription: 'Fully compliant expense reports under this amount will be automatically paid.',
                autoPayCrossBorderFeesDisclosure:
                    'Cross-border payments use the mid-market exchange rate at the time of payment. A 1% variable fee applies to all cross-border payments, except the following currencies: CRC (1.32%), KES (1.01%), MAD (1.60%), NPR (1.05%), UGX (1.47%), UYU (1.12%).\n\nExact rates and fees cannot be previewed prior to payment when a report is auto-paid. A complete itemized breakdown (including the exact exchange rate, fees, and final amount) is available on the report immediately after payment.',
                unlockFeatureEnableWorkflowsSubtitle: (featureName: string) => `Add ${featureName} to unlock this feature.`,
                enableFeatureSubtitle: (featureName: string, moreFeaturesLink?: string) => `Go to [more features](${moreFeaturesLink}) and enable ${featureName} to unlock this feature.`,
            },
            agentsPromoBanner: {
                title: 'Don’t see the rule you need? Add an agent',
                subtitle: 'Add complex rules and reduce manual approvals with custom agents.',
                cta: 'Try it out',
            },
            quickbooksOnlineRulesImport: {
                title: 'Import QuickBooks Online rules',
                instructionsTitle: 'Export your rules from QuickBooks Online',
                instructionsSteps:
                    '<ol><li>In QuickBooks Online, go to Accounting > Rules.</li><li>Select the arrow next to New rule, then select Export rules.</li><li>Save the file, then upload it here.</li></ol>',
                bankAccountNote: 'A QuickBooks Online rule for one bank account applies to every expense in this workspace.',
                invalidFile: "This file isn't a QuickBooks Online rules export. Export your rules from QuickBooks Online, then upload that file.",
                rulesFound: ({count}: {count: number}) => ({
                    one: 'We found 1 rule in your file.',
                    other: `We found ${count} rules in your file.`,
                }),
                rulesToImport: ({count}: {count: number}) => ({
                    one: '1 rule will be imported',
                    other: `${count} rules will be imported`,
                }),
                rulesWillOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 rule will override an existing rule above it',
                    other: `${count} rules will override existing rules above them`,
                }),
                rulesNotImportable: ({count}: {count: number}) => ({
                    one: "1 rule can't be imported",
                    other: `${count} rules can't be imported`,
                }),
                rulesAlreadyInWorkspace: ({count}: {count: number}) => ({
                    one: '1 rule already exists',
                    other: `${count} rules already exist`,
                }),
                fieldMappingTitle: 'How fields map',
                payee: 'Payee',
                memo: 'Memo',
                class: 'Class',
                customer: 'Customer',
                location: 'Location',
                tagListTag: ({tagListName}: {tagListName: string}) => `${tagListName} tag`,
                rulesImported: ({count}: {count: number}) => ({
                    one: '1 rule imported.',
                    other: `${count} rules imported.`,
                }),
                rulesSkipped: ({count}: {count: number}) => ({
                    one: "1 rule skipped. Expensify rules don't support its conditions or actions.",
                    other: `${count} rules skipped. Expensify rules don't support their conditions or actions.`,
                }),
                rulesSkippedForReportFields: ({count}: {count: number}) => ({
                    one: '1 rule skipped. It only sets values that are report fields in this workspace.',
                    other: `${count} rules skipped. They only set values that are report fields in this workspace.`,
                }),
                rulesImportedWithoutSomeSettings: ({count}: {count: number}) => ({
                    one: '1 rule imported without some settings.',
                    other: `${count} rules imported without some settings.`,
                }),
                rulesOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 rule overrides an existing rule above it in QuickBooks Online. To keep their order, delete the imported rules and import again.',
                    other: `${count} rules override existing rules above them in QuickBooks Online. To keep their order, delete the imported rules and import again.`,
                }),
                rulesAlreadyExist: ({count}: {count: number}) => ({
                    one: '1 rule already exists.',
                    other: `${count} rules already exist.`,
                }),
                classNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Class not set on 1 rule. Classes are report fields in this workspace.',
                    other: `Class not set on ${count} rules. Classes are report fields in this workspace.`,
                }),
                customerNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Customer not set on 1 rule. Customers are report fields in this workspace.',
                    other: `Customer not set on ${count} rules. Customers are report fields in this workspace.`,
                }),
                locationNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Location not set on 1 rule. Locations are report fields in this workspace.',
                    other: `Location not set on ${count} rules. Locations are report fields in this workspace.`,
                }),
            },
            merchantRules: {
                title: 'Merchant',
                subtitle: 'Set merchant rules so expenses arrive correctly coded and require less cleanup.',
                addRule: 'Add merchant rule',
                findRule: 'Find merchant rule',
                createRuleFromExpenseAction: 'Create a rule',
                createRuleFromExpensePrompt: 'to apply your changes to all expenses that match your criteria.',
                addRuleTitle: 'Add rule',
                editRuleTitle: 'Edit rule',
                importRulesTitle: 'Import merchant rules',
                importRulesSupportingText: 'Map each column in your spreadsheet to a merchant rule field. Once everything looks good, click below to import your rules.',
                importColumnMerchantIs: 'Merchant is',
                importColumnMerchantContains: 'Merchant contains',
                importColumnUpdatedMerchant: 'Updated merchant',
                importColumnUpdatedCategory: 'Updated category',
                importColumnUpdatedTag: 'Updated tag',
                importColumnUpdatedDescription: 'Updated description',
                importColumnUpdatedVendor: 'Updated vendor',
                expensesWith: 'For expenses with:',
                expensesExactlyMatching: 'For expenses exactly matching:',
                applyUpdates: 'Apply these updates:',
                saveRule: 'Save rule',
                previewMatches: 'Preview matches',
                previewMatchesDescription: 'See how this rule applies to your expenses',
                preview: 'Preview',
                confirmError: 'Enter merchant and apply at least one update',
                confirmErrorMerchant: 'Please enter merchant',
                confirmErrorUpdate: 'Please apply at least one update',
                previewMatchesEmptyStateTitle: 'Nothing to show',
                previewMatchesEmptyStateSubtitle: 'No unsubmitted expenses match this rule.',
                deleteRule: 'Delete rule',
                deleteRuleConfirmation: 'Are you sure you want to delete this rule?',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `If merchant ${isExactMatch ? 'exactly matches' : 'contains'} "${merchantName}"`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `Rename merchant to "${merchantName}"`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `Update ${fieldName} to "${fieldValue}"`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `Mark as  "${reimbursable ? 'reimbursable' : 'non-reimbursable'}"`,
                ruleSummarySubtitleBillable: (billable: boolean) => `Mark as "${billable ? 'billable' : 'non-billable'}"`,
                vendorUnavailable: 'Vendor unavailable',
                matchType: 'Match type',
                matchTypeContains: 'Contains',
                matchTypeExact: 'Exactly matches',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: 'Airlines',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: 'Alcohol and bars',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon and bookstores',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: 'Automotive',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: 'Car rentals',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: 'Dining',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: 'Fuel and gas',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: 'Government and non-profits',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: 'Groceries',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: 'Gyms and fitness',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: 'Healthcare',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: 'Hotels',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: 'Internet and phone',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: 'Office supplies',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: 'Parking and tolls',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: 'Professional services',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: 'Retail',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: 'Shipping and delivery',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: 'Software',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: 'Transit and rideshare',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: 'Travel agencies',
                },
                dateMatchTypeOn: 'On',
                dateMatchTypeBefore: 'Before',
                dateMatchTypeAfter: 'After',
                hasOrDoesNotHave: "Has/Doesn't have",
                amountMatchTypeEqualTo: 'Equal to',
                amountMatchTypeGreaterThan: 'Greater than',
                amountMatchTypeLessThan: 'Less than',
                duplicateRuleTitle: 'Similar rule already exists',
                duplicateRulePrompt: (conditionName: string) => `Your existing rule for "${conditionName}" will take priority over this one. Save anyway?`,
                saveAnyway: 'Save anyway',
                cardClearsAmountTitle: 'Remove amount default?',
                cardClearsAmountPrompt: 'Card expenses already have an amount. Choosing a card will remove the amount default from this rule.',
                removeAmount: 'Remove amount',
                savingClearsAmountPrompt: 'Card expenses already have an amount. Saving will remove the amount default from this rule.',
                amountClearsCardTitle: 'Remove card condition?',
                amountClearsCardPrompt: 'Card expenses already have an amount. Setting an amount will remove the card condition from this rule.',
                removeCard: 'Remove card',
                applyToExistingUnsubmittedExpenses: 'Apply to existing unsubmitted expenses',
                expenseDefaultsTitle: 'Expense defaults',
                expenseDefaultsSubtitle: 'Update fields without submitter doing anything',
                ifAnyExpenseMatches: 'If any expense matches:',
                thenApplyFollowingDefaults: 'Then apply the following defaults:',
                confirmErrorCategory: 'Please select a category',
                confirmErrorCondition: 'Please add at least one condition',
                confirmErrorConditionAndDefault: 'Add at least one condition, and apply at least one default',
            },
            newRule: {
                title: 'New rule',
                subtitle: 'What do you want to do?',
                startWithTemplate: 'Start with a template',
                restrictCardSpend: 'Restrict card spend',
                restrictCardSpendDescription: 'Block or limit spend at the point of sale',
                flagForReview: 'Flag for review',
                flagForReviewDescription: 'Notify when your conditions are met',
                requireFields: 'Require fields',
                requireFieldsDescription: 'Receipts, categories, etc.',
                applyExpenseDefaults: 'Apply expense defaults',
                applyExpenseDefaultsDescription: 'Update fields automatically',
                describeItBelow: 'Or just describe it below',
                describeRulePlaceholder: 'Block all spend above $2,000',
                selectTemplateOrDescribe: 'Select a template or describe a rule to continue',
                describe: 'Describe',
                describeRule: 'Describe your rule and have Concierge build the rule for you',
                describeRuleInputLabel: 'Describe the rule',
                promptErrors: {
                    unsupported: "That rule isn't supported yet — we're working on it. Please try a different rule for now.",
                    unintelligible: 'Try phrasing your rule like: if expenses have a value over $100, then require a receipt.',
                    multipleRules: 'One rule at a time, please — try describing a single rule, like: block retail purchases on all cards.',
                    categoryHasRule: 'That category already has a rule. Edit the existing rule or describe a rule for another category.',
                },
                impossible: {
                    noTrigger: "Rules can't start from that event.",
                    noCapability: "Rules can't do that.",
                    missingData: "Expensify doesn't have that information.",
                    retroactive: 'Rules only apply to new activity.',
                    historyLimit: "Rules can't look back that far.",
                    useSuggestion: 'Use suggestion',
                    explanationWithSuggestion: (explanation: string) => `${explanation} Try the suggestion below instead:`,
                },
                quotedText: (text: string) => `"${text}"`,
                createAnyway: 'Create anyway',
            },
            expenseDefaultsTable: {
                tableColumnType: 'Type',
                tableColumnCondition: 'Condition',
                tableColumnRule: 'Rule',
                findRule: 'Find rule',
                rename: 'Rename',
                update: 'Update',
                categoryIs: (category: string) => `Category is "${category}"`,
                merchantContains: (merchant: string) => `Merchant contains "${merchant}"`,
                merchantExactlyMatches: (merchant: string) => `Merchant exactly matches "${merchant}"`,
                tagIs: (tag: string) => `Tag is "${tag}"`,
                merchantTypeIs: (merchantType: string) => `Merchant type is "${merchantType}"`,
                currencyIs: (currency: string) => `Currency is "${currency}"`,
                cardIs: (card: string) => `Card is "${card}"`,
                taxRateIs: (taxRate: string) => `Tax rate is "${taxRate}"`,
                submitterIs: (submitter: string) => `Submitter is "${submitter}"`,
                reimbursableIs: (reimbursable: string) => `Reimbursable is "${reimbursable}"`,
                billableIs: (billable: string) => `Billable is "${billable}"`,
                // @context The comparison already reads as a phrase, such as "on 2026-01-01" or "before 2026-01-01".
                dateIs: (comparison: string) => `Date is ${comparison}`,
                // @context The comparison already reads as a phrase, such as "greater than $30.00".
                amountIs: (comparison: string) => `Amount is ${comparison}`,
                hasValue: (value: string) => `Has "${value}"`,
                doesNotHaveValue: (value: string) => `Doesn't have "${value}"`,
            },
            merchantTypeRule: {
                merchantType: 'Merchant type',
                saveRule: 'Save rule',
                confirmErrorCategory: 'Please select a category.',
            },
            requireFieldsTable: {
                tableColumnType: 'Type',
                typeLabel: 'Require',
                tableColumnCondition: 'Condition',
                tableColumnRule: 'Rule',
                findRule: 'Find rule',
                conditionCategoryIs: (category: string) => `Category is "${category}"`,
                requireDescription: 'Require description',
                requireAttendees: 'Require attendees',
                requireReceipt: 'Require receipt',
                requireItemizedReceipt: 'Require itemized receipt',
                requireItemizedReceiptOver: (amount: string) => `Require itemized receipt over ${amount}`,
                requireReceiptOver: (amount: string) => `Require receipt over ${amount}`,
                doNotRequireReceipt: "Don't require receipt",
                doNotRequireItemizedReceipt: "Don't require itemized receipt",
            },
            requireFieldsEmptyState: {
                title: 'Catch missing details upfront',
                subtitle: 'Require or waive expense fields for specific categories.',
                cta: 'Create field requirement rule',
            },
            categoriesDisabledEmptyState: {
                title: 'Categories are not enabled',
                subtitle: 'Enable categories to gain more control of your spend.',
            },
            taxesDisabledEmptyState: {
                title: 'Taxes are not enabled',
                subtitle: 'Enable taxes to document and reclaim eligible taxes.',
                cta: 'Enable taxes',
            },
            requireFieldsRule: {
                title: 'Field requirements',
                subtitle: 'Require specific expense fields or waive requiring them.',
                requireDirection: 'Require',
                doNotRequireDirection: "Don't require",
                doTheFollowing: 'Do the following:',
                itemizedReceipt: 'Itemized receipt',
                saveRule: 'Save rule',
                confirmErrorCategory: 'Please select a category.',
                confirmErrorDoNotRequireField: 'Please select at least one field.',
                receiptDisabledWhenItemizedRequired: 'Receipts are always required when itemized receipts are also required.',
                itemizedDisabledWhenReceiptWaived: "Itemized receipts aren't required if any receipt also isn't required.",
            },
            flagForReviewTable: {
                tableColumnType: 'Type',
                tableColumnCondition: 'Condition',
                tableColumnRule: 'Rule',
                findRule: 'Find rule',
                typeLabel: 'Flag',
                conditionCategoryAndAmount: (category: string, amount: string) => `Category is "${category}" and amount above ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `Category is "${category}" and daily category total above ${amount}`,
                flagForReview: 'Flag for review',
            },
            flagForReviewEmptyState: {
                title: 'Surface expenses that need a closer look',
                subtitle: 'Alert approvers when specific expenses are worth an extra review.',
                cta: 'Create flag rule',
            },
            agentRulesEmptyState: {
                title: 'No agent rules added',
                subtitle: 'Create a rule to automate your workspace policies.',
                cta: 'Add AI rule',
            },
            flagForReviewRule: {
                title: 'Flag for review',
                subtitle: 'Notify approvers when the following conditions are met.',
                saveRule: 'Save rule',
                confirmErrorCategory: 'Please select a category.',
                confirmErrorAmount: 'Please enter an amount.',
                thenFlagForReview: 'Then flag for review when:',
                thenDoTheFollowing: 'Then do the following:',
                flagType: 'Flag type',
                flagTypeWarning: 'Warning',
                flagTypeWarningDescription: 'Submitter will be warned, but can still submit expense',
            },
            categoryRules: {
                title: 'Category rules',
                approver: 'Approver',
                requireDescription: 'Require description',
                requireFields: 'Require fields',
                requiredFieldsTitle: 'Required fields',
                requiredFieldsDescription: (categoryName: string) => `This will apply to all expenses categorized as <strong>${categoryName}</strong>.`,
                requireAttendees: 'Require attendees',
                descriptionHint: 'Description hint',
                descriptionHintDescription: (categoryName: string) =>
                    `Remind employees to provide additional information for “${categoryName}” spend. This hint appears in the description field on expenses.`,
                descriptionHintLabel: 'Hint',
                descriptionHintSubtitle: 'Pro-tip: The shorter the better!',
                maxAmount: 'Max amount',
                flagAmountsOver: 'Flag amounts over',
                flagAmountsOverDescription: (categoryName: string) => `Applies to the category “${categoryName}”.`,
                flagAmountsOverSubtitle: 'This overrides the max amount for all expenses.',
                expenseLimitType: 'Expense limit type',
                expenseLimitTypes: {
                    expense: 'Individual expense',
                    expenseSubtitle:
                        'Flag expense amounts by category. This rule overrides the general workspace rule for max expense amount. Multi-day reservations are evaluated using the per-night average.',
                    daily: 'Category total',
                    dailySubtitle: 'Flag total daily category spend per expense report.',
                },
                requireReceiptsOver: 'Require receipts over',
                requireReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Default`,
                    never: 'Never require receipts',
                    always: 'Always require receipts',
                },
                requireItemizedReceiptsOver: 'Require itemized receipts over',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Default`,
                    never: 'Never require itemized receipts',
                    always: 'Always require itemized receipts',
                },
                defaultTaxRate: 'Default tax rate',
                enableWorkflows: (moreFeaturesLink: string) => `Go to [More features](${moreFeaturesLink}) and enable workflows, then add approvals to unlock this feature.`,
                createNewRule: 'Create new rule',
                contextualFlagForReview: (amount: string) => `If amount is above ${amount}, flag for review`,
                contextualFlagForReviewDaily: (amount: string) => `If daily category total is above ${amount}, flag for review`,
            },
            customRules: {
                title: 'Expense policy',
                cardSubtitle: 'Upload your expense policy to ensure everyone knows what they can and cannot expense.',
                policyDocument: 'Policy document',
                policyText: 'Policy text',
            },
            spendRules: {
                title: 'Spend',
                subtitle: 'Approve or decline Expensify Card transactions in realtime.',
                defaultRuleDescription: 'All cards',
                block: 'Block',
                defaultRuleTitle: 'Categories: Adult services, ATMs, gambling, money transfers',
                defaultRuleSummary: 'Categories including adult services, ATMs, gambling, and money transfers',
                findRule: 'Find rule',
                defaultSection: 'Default',
                customRulesSection: 'Custom rules',
                defaultRulesCannotBeDeleted: 'Default rules cannot be deleted',
                tableColumnType: 'Type',
                tableColumnCard: 'Card',
                tableColumnRule: 'Rule',
                cardRulesUpsell: {
                    title: 'Get the Expensify Card and control spend',
                    subtitle: 'With the Expensify Card you can set rules for max spend, block or allow certain merchants or types of purchases. You also get 2% cash back.',
                    cta: 'Get the card',
                },
                builtInProtectionModal: {
                    title: 'Expensify Cards offer built-in protection - always',
                    description: `Expensify always declines these charges:\n\n  • Adult services\n  • ATMs\n  • Gambling\n  • Money transfers\n\nAdd more spend rules to protect company cash flow.`,
                },
                addSpendRule: 'Add spend rule',
                editRuleTitle: 'Edit rule',
                restrictCardSpendTitle: 'Restrict card spend',
                permittedCurrencies: 'Permitted currencies',
                setRestrictions: 'Set restrictions',
                merchantRestrictions: 'Merchant restrictions',
                blockedMerchant: 'Blocked merchant',
                blockedMerchantTypes: 'Blocked merchant types',
                maxAmountAbove: ({amount}: {amount: string}) => `above ${amount}`,
                cardPageTitle: 'Card',
                cardsSectionTitle: 'Cards',
                chooseCards: 'Choose cards',
                saveRule: 'Save rule',
                deleteRule: 'Delete rule',
                deleteRuleConfirmation: 'Are you sure you want to delete this rule?',
                allow: 'Allow',
                spendRuleSectionTitle: 'Spend rules',
                restrictMerchants: 'Restrict merchants',
                addMerchant: 'Add merchant',
                merchantContains: 'Merchant contains',
                merchantExactlyMatches: 'Merchant exactly matches',
                noBlockedMerchants: 'No blocked merchants',
                addMerchantToBlockSpend: 'Add a merchant to block spend',
                noAllowedMerchants: 'No allowed merchants',
                addMerchantToAllowSpend: 'Add a merchant to allow spend',
                matchType: 'Match type',
                matchTypeContains: 'Contains',
                matchTypeExact: 'Matches exactly',
                merchantTypes: 'Merchant types',
                maxAmount: 'Max amount',
                allowedMerchants: 'Allowed merchants',
                allowedMerchantTypes: 'Allowed merchant types',
                blockedMerchants: 'Blocked merchants',
                maxAmountCurrencyMismatchTitle: 'Currency mismatch',
                maxAmountCurrencyMismatchPrompt: 'To set a max amount, select cards that settle in the same currency.',
                currenciesCurrencyMismatchTitle: 'Currency mismatch',
                currenciesCurrencyMismatchPrompt: 'To set preferred currencies, select cards that settle in the same currency.',
                reviewSelectedCards: 'Review selected cards',
                allCurrencies: 'All currencies',
                settlementCurrencyPermittedSubtitle: 'The card settlement currency is always permitted',
                summaryMoreCount: ({summary, count}: {summary: string; count: number}) => (count > 0 ? `${summary}, +${count} more` : summary),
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Blocked' : 'Allowed'} ${shownCount > 1 ? 'merchants' : 'merchant'}: ${merchants}${hiddenCount > 0 ? `, +${hiddenCount} more` : ''}`,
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Blocked' : 'Allowed'} ${shownCount > 1 ? 'categories' : 'category'}: ${categories}${hiddenCount > 0 ? `, +${hiddenCount} more` : ''}`,

                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `Allowed ${shownCount > 1 ? 'currencies' : 'currency'}: ${currencies}${hiddenCount > 0 ? `, +${hiddenCount} more` : ''}`,
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: 'Apply at least one spend rule to one card',
                confirmErrorCardRequired: 'Card is a required field',
                confirmErrorApplyAtLeastOneSpendRule: 'Apply at least one spend rule',
                categories: 'Categories',
                tags: 'Tags',
                merchants: 'Merchants',
                multipleConditions: 'Multiple conditions',
                currencies: 'Currencies',
                noAvailableCards: 'All cards already have a rule',
                noAvailableCardsSubtitle: 'Edit an existing card rule to make changes',
                noCardsIssuedTitle: 'No Expensify Cards issued',
                noCardsIssuedSubtitle: 'Issue Expensify Cards to create spend rules',
                max: 'Max',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: 'Airlines',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: 'Alcohol and bars',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon and bookstores',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: 'Automotive',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: 'Car rentals',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: 'Dining',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: 'Fuel and gas',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: 'Government and non-profits',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: 'Groceries',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: 'Gyms and fitness',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: 'Healthcare',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: 'Hotels',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: 'Internet and phone',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: 'Office supplies',
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: 'Parking and tolls',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: 'Professional services',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: 'Retail',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: 'Shipping and delivery',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: 'Software',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: 'Transit and rideshare',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: 'Travel agencies',
                },
            },
            agentRules: {
                title: 'Agent rules',
                subtitle: 'Set rules for how AI agents handle expenses on this workspace.',
                revampSubtitle: 'Describe flexible rules that run when you need.',
                enforcedBy: 'Agent rules are enforced by',
                ruleBotName: 'RuleBot',
                addRule: 'Add agent rule',
                findRule: 'Find agent rule',
                addRuleTitle: 'Add rule',
                newRuleTitle: 'New rule',
                editRuleTitle: 'Edit rule',
                deleteRule: 'Delete rule',
                deleteRuleConfirmation: 'Are you sure you want to delete this rule?',
                unableToRemoveTitle: 'Unable to remove',
                unableToRemovePrompt: (rulesRoute: string) =>
                    `The <a href="${rulesRoute}">agent rules</a> being enforced by RuleBot need to be removed from your workspace first before you can remove this agent.`,
                unableToCloseAccountTitle: 'Unable to close account',
                unableToCloseAccountPrompt: (rulesRoute: string) =>
                    `The <a href="${rulesRoute}">agent rules</a> being enforced by RuleBot need to be removed from your workspace first before you can close this account.`,
                unableToDeleteAgentTitle: 'Unable to delete agent',
                unableToDeleteAgentPrompt: (rulesRoute: string) =>
                    `The <a href="${rulesRoute}">agent rules</a> being enforced by RuleBot need to be removed from your workspace first before you can delete this agent.`,
                unableToChangeRoleTitle: 'Unable to change role',
                unableToChangeRolePrompt: (rulesRoute: string) =>
                    `The <a href="${rulesRoute}">agent rules</a> being enforced by RuleBot need to be removed from your workspace first before you can change this agent's role.`,
                describeRuleTitle: 'Describe the rule for your AI agent to follow',
                describeRuleHeadline: 'Describe your rule',
                describeRuleForConcierge: 'Describe your rule and Concierge will build it',
                disclaimer: 'AI agents can make mistakes.',
                createRule: 'Create rule',
                saveAnyway: 'Save anyway',
                applyToExistingUnsubmittedExpenses: 'Apply to existing unsubmitted expenses',
                checkingRule: 'Checking your rule...',
                standardRuleExplanation: 'A standard rule can do this without an agent, and you can review it before you save it.',
                useStandardRule: 'Use standard rule',
                fallbackBanner: "This isn't a standard rule, so we drafted an agent rule. Agent rules run when an expense or report is created or updated.",
                fallbackBannerWithExplanation: (explanation: string) =>
                    `This isn't a standard rule, so we drafted an agent rule. Agent rules run when an expense or report is created or updated. ${explanation}`,
                agentCreatedTitle: 'RuleBot has been added to your workspace!',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>To enforce your agent rules, we’ve created an agent for you and added it as an admin to your workspace.<br><br>Edit your agent’s details in <a href="${agentsRoute}">Account &gt; Agents</a>.</muted-text>`,
                suggestionsTab: 'Suggested',
                writeTab: 'Custom',
                findSuggestion: 'Find a rule',
                emptySuggestionsTitle: 'No suggestions available',
                emptySuggestionsSubtitle: 'Try writing your own rule.',
                noMatchingSuggestions: `<muted-text-label>We couldn't find a matching rule. <a>Create your own</a>.</muted-text-label>`,
                gotIt: 'Got it',
            },
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: 'Collect',
                    description: 'For teams looking to automate their processes.',
                },
                corporate: {
                    label: 'Control',
                    description: 'For organizations with advanced requirements.',
                },
                submit2026: {
                    label: 'Submit',
                    description: 'For employees looking to submit expenses to their employer.',
                },
            },
            description: "Choose a plan that's right for you.",
            subscriptionLink: 'Learn more',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `You've committed to 1 active member on the Control plan until your annual subscription ends on ${annualSubscriptionEndDate}. You can switch to pay-per-use subscription and downgrade to the Collect plan starting ${annualSubscriptionEndDate} by disabling auto-renew in`,
                other: `You've committed to ${count} active members on the Control plan until your annual subscription ends on ${annualSubscriptionEndDate}. You can switch to pay-per-use subscription and downgrade to the Collect plan starting ${annualSubscriptionEndDate} by disabling auto-renew in`,
            }),
            subscriptions: 'Subscriptions',
        },
    },
    getAssistancePage: {
        title: 'Get assistance',
        subtitle: "We're here to clear your path to greatness!",
        description: 'Choose from the support options below:',
        chatWithConcierge: 'Chat with Concierge',
        scheduleSetupCall: 'Schedule a setup call',
        scheduleACall: 'Schedule call',
        questionMarkButtonTooltip: 'Get assistance from our team',
        exploreHelpDocs: 'Explore help docs',
        registerForWebinar: 'Webinar',
        onboardingHelp: 'Onboarding help',
    },
    emojiPicker: {
        emojiNotSelected: 'Emoji not selected',
        skinTonePickerLabel: 'Change default skin tone',
        headers: {
            frequentlyUsed: 'Frequently Used',
            smileysAndEmotion: 'Smileys & Emotion',
            peopleAndBody: 'People & Body',
            animalsAndNature: 'Animals & Nature',
            foodAndDrink: 'Food & Drinks',
            travelAndPlaces: 'Travel & Places',
            activities: 'Activities',
            objects: 'Objects',
            symbols: 'Symbols',
            flags: 'Flags',
        },
    },
    newRoomPage: {
        newRoom: 'New room',
        groupName: 'Group name',
        roomName: 'Room name',
        visibility: 'Visibility',
        restrictedDescription: 'People in your workspace can find this room',
        privateDescription: 'People invited to this room can find it',
        publicDescription: 'Anyone can find this room',
        // eslint-disable-next-line hosted/naming-convention
        public_announceDescription: 'Anyone can find this room',
        createRoom: 'Create room',
        roomAlreadyExistsError: 'A room with this name already exists',
        roomNameReservedError: (reservedName: string) => `${reservedName} is a default room on all workspaces. Please choose another name.`,
        roomNameInvalidError: 'Room names can only include lowercase letters, numbers, and hyphens',
        pleaseEnterRoomName: 'Please enter a room name',
        pleaseSelectWorkspace: 'Please select a workspace',
        renamedRoomAction: (oldName: string, newName: string, isExpenseReport: boolean, actorName?: string) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}renamed to "${newName}" (previously "${oldName}")` : `${actor}renamed this room to "${newName}" (previously "${oldName}")`;
        },
        roomRenamedTo: (newName: string) => `Room renamed to ${newName}`,
        social: 'social',
        selectAWorkspace: 'Select a workspace',
        growlMessageOnRenameError: 'Unable to rename workspace room. Please check your connection and try again.',
        visibilityOptions: {
            restricted: 'Workspace', // the translation for "restricted" visibility is actually workspace. This is so we can display restricted visibility rooms as "workspace" without having to change what's stored.
            private: 'Private',
            public: 'Public',
            // eslint-disable-next-line hosted/naming-convention
            public_announce: 'Public Announce',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: 'Submit and Close',
        submitAndApprove: 'Submit and Approve',
        advanced: 'ADVANCED',
        dynamicExternal: 'DYNAMIC_EXTERNAL',
        smartReport: 'SMARTREPORT',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `set the default business bank account to "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `removed the default business bank account "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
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
            `changed the default business bank account to "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}" (previously "${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber}")`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `changed the company address to "${newAddress}" (previously "${previousAddress}")` : `set the company address to "${newAddress}"`,
        addApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) => `added ${approverName} (${approverEmail}) as an approver for the ${field} "${name}"`,
        deleteApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) =>
            `removed ${approverName} (${approverEmail}) as an approver for the ${field} "${name}"`,
        updateApprovalRule: (field: string, name: string, newApproverEmail: string, newApproverName: string | undefined, oldApproverEmail: string, oldApproverName: string | undefined) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);

            return `changed the approver for the ${field} "${name}" to ${formatApprover(newApproverName, newApproverEmail)} (previously ${formatApprover(
                oldApproverName,
                oldApproverEmail,
            )})`;
        },
        addCategory: (categoryName: string) => `added the category "${categoryName}"`,
        addVendor: (vendorName: string) => `added the vendor "${vendorName}"`,
        deleteCategory: (categoryName: string) => `removed the category "${categoryName}"`,
        updateCategory: (categoryName: string, oldValue: boolean) => `${oldValue ? 'disabled' : 'enabled'} the category "${categoryName}"`,
        updateCategoryPayrollCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `added the payroll code "${newValue}" to the category "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `removed the payroll code "${oldValue}" from the category "${categoryName}"`;
            }
            return `changed the "${categoryName}" category payroll code to “${newValue}” (previously “${oldValue}”)`;
        },
        updateCategoryGLCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `added the GL code "${newValue}” to the category "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `removed the GL code "${oldValue}" from the category "${categoryName}"`;
            }
            return `changed the “${categoryName}” category GL code to “${newValue}” (previously “${oldValue}“)`;
        },
        updateAreCommentsRequired: (categoryName: string, oldValue: boolean) => {
            return `changed the "${categoryName}" category description to ${!oldValue ? 'required' : 'not required'} (previously ${!oldValue ? 'not required' : 'required'})`;
        },
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `changed the "${categoryName}" category attendees to ${newValue ? 'required' : 'not required'} (previously ${newValue ? 'not required' : 'required'})`;
        },
        updateCategoryMaxExpenseAmount: (categoryName: string, newAmount?: string, oldAmount?: string) => {
            if (newAmount && !oldAmount) {
                return `added a ${newAmount} max amount to the category "${categoryName}"`;
            }
            if (oldAmount && !newAmount) {
                return `removed the ${oldAmount} max amount from the category "${categoryName}"`;
            }
            return `changed the "${categoryName}" category max amount to ${newAmount} (previously ${oldAmount})`;
        },
        updateCategoryExpenseLimitType: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `added a limit type of ${newValue} to the category "${categoryName}"`;
            }
            return `changed the "${categoryName}" category limit type to ${newValue} (previously ${oldValue})`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `updated the category "${categoryName}" by changing Receipts to ${newValue}`;
            }
            return `changed the "${categoryName}" category to ${newValue} (previously ${oldValue})`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName: string, oldValue: string | undefined, newValue: string) => {
            if (!oldValue) {
                return `updated the category "${categoryName}" by changing Itemized receipts to ${newValue}`;
            }
            return `changed the "${categoryName}" category Itemized receipts to ${newValue} (previously ${oldValue})`;
        },
        setCategoryName: (oldName: string, newName: string) => `renamed the category "${oldName}" to "${newName}"`,
        setCategoryVisibility: (members: string, categories: string) => `set ${members} to only see ${categories}`,
        changedCategoryVisibility: (members: string, categories: string) => `changed ${members} to only see ${categories}`,
        clearedCategoryVisibility: (members: string) => `changed ${members} to see all categories`,
        quotedCategoryName: (categoryName: string) => `"${categoryName}"`,
        oneCategory: (categoryName: string) => `the ${categoryName} category`,
        someCategories: (categoryList: string) => `the ${categoryList} categories`,
        everyone: 'everyone',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 category',
            other: `${count} categories`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 member',
            other: `${count} members`,
        }),
        categoryVisibilityCategoriesList: (categoryList: string) => `Categories: ${categoryList}`,
        categoryVisibilityMembersList: (memberList: string) => `Members: ${memberList}`,
        categoryVisibilityReasonDeleted: ', since their only category was deleted. Update their category visibility if needed.',
        categoryVisibilityReasonDisabled: ', since their only category was disabled. Update their category visibility if needed.',
        updatedDescriptionHint: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!newValue) {
                return `removed the description hint "${oldValue}" from the category "${categoryName}"`;
            }

            return !oldValue
                ? `added the description hint "${newValue}" to the category "${categoryName}"`
                : `changed the "${categoryName}" category description hint to “${newValue}” (previously “${oldValue}”)`;
        },
        updateCategories: (count: number) => `updated ${count} categories`,
        updateTagListName: (oldName: string, newName: string) => `changed the tag list name to "${newName}" (previously "${oldName}")`,
        updateTagList: (tagListName: string) => `updated tags on the list "${tagListName}"`,
        updateTagListRequired: (tagListsName: string, isRequired: boolean) => `changed tag list "${tagListsName}" to ${isRequired ? 'required' : 'not required'}`,
        importTags: 'imported tags from a spreadsheet',
        deletedAllTags: 'deleted all tags',
        addTag: (tagListName: string, tagName?: string) => `added the tag "${tagName}" to the list "${tagListName}"`,
        updateTagName: (tagListName: string, newName: string, oldName: string) => `updated the tag list "${tagListName}" by changing the tag "${oldName}" to "${newName}"`,
        updateTagEnabled: (tagListName: string, tagName?: string, enabled?: boolean) => `${enabled ? 'enabled' : 'disabled'} the tag "${tagName}" on the list "${tagListName}"`,
        deleteTag: (tagListName: string, tagName?: string) => `removed the tag "${tagName}" from the list "${tagListName}"`,
        deleteMultipleTags: (count?: string, tagListName?: string) => `removed "${count}" tags from the list "${tagListName}"`,
        updateTag: (tagListName: string, newValue: string, tagName: string, updatedField: string, oldValue?: string) => {
            if (oldValue) {
                return `updated the tag "${tagName}" on the list "${tagListName}" by changing the ${updatedField} to "${newValue}" (previously "${oldValue}")`;
            }
            return `updated the tag "${tagName}" on the list "${tagListName}" by adding a ${updatedField} of "${newValue}"`;
        },
        updateCustomUnit: (customUnitName: string, newValue: string, oldValue: string, updatedField: string) =>
            `changed the ${customUnitName} ${updatedField} to "${newValue}" (previously "${oldValue}")`,
        updateCustomUnitTaxEnabled: (newValue: boolean) => `${newValue ? 'enabled' : 'disabled'} tax tracking on distance rates`,
        updateCustomUnitDefaultCategory: (customUnitName: string, newValue?: string, oldValue?: string) =>
            `changed the ${customUnitName} default category to "${newValue}" ${oldValue ? `(previously "${oldValue}")` : ''}`,
        importCustomUnitRates: (customUnitName: string) => `imported rates for custom unit "${customUnitName}"`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `added ${customUnitName} rate "${rateName}"`,
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `added "${rateName}" rate of ${rateValue}`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) => `added "${rateName}" rate of ${rateValue}, valid from ${startDate}`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `added "${rateName}" rate of ${rateValue}, valid until ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `added "${rateName}" rate of ${rateValue}, valid from ${startDate} - ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `, with ${taxReclaimableAmount} tax reclaimable under "${taxRateName}"`,
        deleteCustomUnitRate: (customUnitName: string, rateName: string) => `removed the "${customUnitName}" rate "${rateName}"`,
        updateCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, customUnitSubRateName: string, oldValue: string, newValue: string, updatedField: string) =>
            `changed "${customUnitName}" rate "${customUnitRateName}" sub-rate "${customUnitSubRateName}" ${updatedField} to "${newValue}" (previously "${oldValue}")`,
        removedCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, removedSubRateName: string) =>
            `removed "${customUnitName}" rate "${customUnitRateName}" sub-rate "${removedSubRateName}"`,
        addedReportField: (fieldType: string, fieldName?: string, defaultValue?: string) =>
            `added ${fieldType} report field "${fieldName}"${defaultValue ? ` with default value "${defaultValue}"` : ''}`,
        updatedCustomUnitRate: (customUnitName: string, customUnitRateName: string, updatedField: string, newValue: string, oldValue: string) =>
            `changed the rate of the ${customUnitName} ${updatedField} "${customUnitRateName}" to "${newValue}" (previously "${oldValue}")`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `changed the tax rate on the distance rate "${customUnitRateName}" to "${newTaxRate}" (previously "${oldTaxRate}")`;
            }
            return `added the tax rate "${newTaxRate}" to the distance rate "${customUnitRateName}"`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName: string, newValue: number, oldValue?: number) => {
            if (oldValue !== undefined) {
                return `changed the tax reclaimable portion on the distance rate "${customUnitRateName}" to "${newValue}%" (previously "${oldValue}%")`;
            }
            return `added a tax reclaimable portion of "${newValue}%" to the distance rate "${customUnitRateName}"`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `renamed the ${customUnitName} rate "${oldValue}" to "${newValue}"`,
        updatedCustomUnitRateEnabled: (customUnitName: string, customUnitRateName: string, newValue: boolean) => {
            return `${newValue ? 'enabled' : 'disabled'} the ${customUnitName} rate "${customUnitRateName}"`;
        },
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) =>
            `updated the distance rate "${rateName}" to apply ${newDateRange} (previously ${oldDateRange})`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `from ${date}`,
        customUnitRateDateRangeUntilEnd: (date: string) => `until ${date}`,
        customUnitRateDateRangeAllDates: () => `for all dates`,
        updateReportFieldDefaultValue: (defaultValue?: string, fieldName?: string) => `set the default value of report field "${fieldName}" to "${defaultValue}"`,
        addedReportFieldOption: (fieldName: string, optionName: string) => `added the option "${optionName}" to the report field "${fieldName}"`,
        removedReportFieldOption: (fieldName: string, optionName: string) => `removed the option "${optionName}" from the report field "${fieldName}"`,
        updateReportFieldOptionDisabled: (fieldName: string, optionName: string, optionEnabled: boolean) =>
            `${optionEnabled ? 'enabled' : 'disabled'} the option "${optionName}" for the report field "${fieldName}"`,
        updateReportFieldAllOptionsDisabled: (fieldName: string, optionName: string, allEnabled: boolean, toggledOptionsCount?: number) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? 'enabled' : 'disabled'} all options for the report field "${fieldName}" `;
            }
            return `${allEnabled ? 'enabled' : 'disabled'} the option "${optionName}" for the report field "${fieldName}", making all options ${allEnabled ? 'enabled' : 'disabled'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `removed ${fieldType} Report Field "${fieldName}"`,
        addedCardFeed: (feedName: string) => `added card feed "${feedName}"`,
        addedExpensifyCardFeed: (feedName: string) => `added "${feedName}" Expensify Card feed`,
        removedCardFeed: (feedName: string) => `removed card feed "${feedName}"`,
        renamedCardFeed: (newName: string, oldName: string) => `renamed card feed to "${newName}" (previously "${oldName}")`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) => `assigned ${email} ${feedName ? `"${feedName}" ` : ''}company card ending in ${cardLastFour}`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) => `unassigned ${email} ${feedName ? `"${feedName}" ` : ''}company card ending in ${cardLastFour}`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) => `${enabled ? 'enabled' : 'disabled'} cardholders to delete card transactions for card feed "${feedName}"`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `changed card feed "${feedName}" statement period end day${newValue ? ` to "${newValue}"` : ''}${previousValue ? ` (previously "${previousValue}")` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `changed card feed "${feedName}" reimbursable setting${newValue ? ` to "${newValue}"` : ''}${previousValue ? ` (previously "${previousValue}")` : ''}`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) => (title ? `added the agent rule "${title}": ${prompt}` : `added an agent rule: ${prompt}`),
            updated: ({title, prompt}: {title: string; prompt: string}) => (title ? `updated the agent rule "${title}" to: ${prompt}` : `updated an agent rule to: ${prompt}`),
            deleted: ({title}: {title: string}) => (title ? `removed the agent rule "${title}"` : 'removed an agent rule'),
        },
        addedRule: 'added a rule',
        updatedRule: 'updated a rule',
        removedRule: 'removed a rule',
        expensifyCardRule: {
            actionVerb: {
                block: 'blocked',
                allow: 'allowed',
            },
            amountOperator: {
                over: 'over',
                under: 'under',
            },
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `amounts ${operator} ${amount}`,
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `currencies ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `currencies not in ${currencies}`,
            theCard: 'the card',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 card',
                other: `${count} cards`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` on ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `removed spend rule from ${cards}`,
            restrictionVerb: {
                block: 'block',
                allow: 'only allow',
            },
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) => `changed spend rule from ${fromAction} to ${toAction} on ${cards}`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'applied spend rule to 1 additional card',
                    other: `applied spend rule to ${count} additional cards`,
                }),
                phraseVerb: {
                    added: 'added',
                    removed: 'removed',
                    changed: 'changed',
                    set: 'set',
                    applied: 'applied',
                },
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} merchant '${value}'` : `merchant '${value}'`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} merchant from '${oldValue}' to '${newValue}'` : `merchant from '${oldValue}' to '${newValue}'`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} spend category '${value}'` : `spend category '${value}'`),
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} spend category from '${oldValue}' to '${newValue}'` : `spend category from '${oldValue}' to '${newValue}'`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} currency '${value}'` : `currency '${value}'`),
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} currency from '${oldValue}' to '${newValue}'` : `currency from '${oldValue}' to '${newValue}'`,
                bodyCurrencyRestriction: 'the currency restriction',
                bodyMaxAmount: 'max amount',
                bodyMaxAmountSet: ({value}: {value: string}) => `max amount to ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `max amount from ${oldValue} to ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'spend rule to 1 additional card',
                    other: `spend rule to ${count} additional cards`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `spend rule from ${cards}`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${content} on ${cards}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `${content} from ${cards}`,
            },
        },
        preventSelfApproval: (oldValue: string, newValue: string) =>
            `updated "Prevent self-approval" to "${newValue === 'true' ? 'Enabled' : 'Disabled'}" (previously "${oldValue === 'true' ? 'Enabled' : 'Disabled'}")`,
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `updated "Prevent marking non-reimbursable reports as paid" to "${newValue === 'true' ? 'Enabled' : 'Disabled'}" (previously "${oldValue === 'true' ? 'Enabled' : 'Disabled'}")`,
        updateSecondSemiMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `set the second semi-monthly report submission date to "${newValue}"`;
            }
            return `updated the second semi-monthly report submission date to "${newValue}" (previously "${oldValue}")`;
        },
        updateMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `set the monthly report submission date to "${newValue}"`;
            }
            return `updated the monthly report submission date to "${newValue}" (previously "${oldValue}")`;
        },
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `set the workspace timezone to "${newValue}"`;
            }
            return `updated the workspace timezone to "${newValue}" (previously "${oldValue}")`;
        },
        updateDefaultBillable: (oldValue: string, newValue: string) => `updated "Re-bill expenses to clients" to "${newValue}" (previously "${oldValue}")`,
        updateDefaultReimbursable: (oldValue: string, newValue: string) => `updated "Cash expense default" to "${newValue}" (previously "${oldValue}")`,
        updateDefaultTitleEnforced: (value: boolean) => `turned "Enforce default report titles" ${value ? 'on' : 'off'}`,
        changedCustomReportNameFormula: (oldValue: string, newValue: string) => `changed the custom report name formula to "${newValue}" (previously "${oldValue}")`,
        renamedWorkspaceNameAction: (oldName: string, newName: string) => `updated the name of this workspace to "${newName}" (previously "${oldName}")`,
        updateWorkspaceDescription: (newDescription: string, oldDescription: string) =>
            !oldDescription
                ? `set the description of this workspace to "${newDescription}"`
                : `updated the description of this workspace to "${newDescription}" (previously "${oldDescription}")`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? 'replaced the expense policy document' : 'added an expense policy document';
            return overviewURL ? `${message} in <a href="${overviewURL}">Workspace &gt; Overview</a>` : message;
        },
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join(' and ');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} and ${submittersNames.at(-1)}`;
            }
            return {
                one: `removed you from ${joinedNames}'s approval workflow and expense chat. Previously submitted reports will remain available for approval in your Inbox.`,
                other: `removed you from ${joinedNames}'s approval workflows and expense chats. Previously submitted reports will remain available for approval in your Inbox.`,
            };
        },
        demotedFromWorkspace: (policyName: string, oldRole: string, newRole: string) =>
            `updated your role in ${policyName} from ${oldRole} to ${newRole}. You have been removed from all submitter expense chats except for you own.`,
        updatedWorkspaceCurrencyAction: (oldCurrency: string, newCurrency: string) => `updated the default currency to ${newCurrency} (previously ${oldCurrency})`,
        updatedWorkspaceFrequencyAction: (oldFrequency: string, newFrequency: string) => `updated the auto-reporting frequency to "${newFrequency}" (previously "${oldFrequency}")`,
        updateApprovalMode: (newValue: string, oldValue?: string) => `updated the approval mode to "${newValue}" (previously "${oldValue}")`,
        archivedWorkspace: 'archived this workspace',
        unarchivedWorkspace: 'unarchived this workspace',
        upgradedWorkspace: 'upgraded this workspace to the Control plan',
        forcedCorporateUpgrade: `This workspace has been upgraded to the Control plan. Click <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">here</a> for more information.`,
        downgradedWorkspace: 'downgraded this workspace to the Collect plan',
        updatedAuditRate: (oldAuditRate: number, newAuditRate: number) =>
            `changed the rate of reports randomly routed for manual approval to ${Math.round(newAuditRate * 100)}% (previously ${Math.round(oldAuditRate * 100)}%)`,
        updatedManualApprovalThreshold: (oldLimit: string, newLimit: string) => `changed the manual approval limit for all expenses to ${newLimit} (previously ${oldLimit})`,
        addBudget: (frequency: string, entityName: string, entityType: string, shared?: string, individual?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? ` with notification threshold of "${notificationThreshold}%"` : '';
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `added ${frequency} individual budget of "${individual}" and ${frequency} shared budget of "${shared}"${thresholdSuffix} to the ${entityType} "${entityName}"`;
            }
            if (typeof individual !== 'undefined') {
                return `added ${frequency} individual budget of "${individual}"${thresholdSuffix} to the ${entityType} "${entityName}"`;
            }
            return `added ${frequency} shared budget of "${shared}"${thresholdSuffix} to the ${entityType} "${entityName}"`;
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
                changesList.push(`changed budget frequency to "${newFrequency}" (previously "${oldFrequency}")`);
            }

            if (sharedChanged) {
                changesList.push(`changed total workspace budget to "${newShared}" (previously "${oldShared}")`);
            }

            if (individualChanged) {
                changesList.push(`changed individual budget to "${newIndividual}" (previously "${oldIndividual}")`);
            }

            if (thresholdChanged) {
                changesList.push(`changed notification threshold to "${newNotificationThreshold}%" (previously "${oldNotificationThreshold}%")`);
            }

            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `updated budget for the ${entityType} "${entityName}"`;
            }

            if (changesList.length === 1) {
                if (frequencyChanged) {
                    return `changed budget frequency for the ${entityType} "${entityName}" to "${newFrequency}" (previously "${oldFrequency}")`;
                }
                if (sharedChanged) {
                    return `changed total workspace budget for the ${entityType} "${entityName}" to "${newShared}" (previously "${oldShared}")`;
                }
                if (individualChanged) {
                    return `changed individual budget for the ${entityType} "${entityName}" to "${newIndividual}" (previously "${oldIndividual}")`;
                }
                return `changed notification threshold for the ${entityType} "${entityName}" to "${newNotificationThreshold}%" (previously "${oldNotificationThreshold}%")`;
            }

            return `updated budget for the ${entityType} "${entityName}": ${changesList.join('; ')}`;
        },
        deleteBudget: (entityType: string, entityName: string, frequency?: string, individual?: string, shared?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? ` with notification threshold of "${notificationThreshold}%"` : '';
            if (shared && individual) {
                return `removed ${frequency} shared budget of "${shared}" and individual budget of "${individual}"${thresholdSuffix} from the ${entityType} "${entityName}"`;
            }
            if (shared) {
                return `removed ${frequency} shared budget of "${shared}"${thresholdSuffix} from the ${entityType} "${entityName}"`;
            }
            if (individual) {
                return `removed ${frequency} individual budget of "${individual}"${thresholdSuffix} from the ${entityType} "${entityName}"`;
            }
            return `removed budget from the ${entityType} "${entityName}"`;
        },
        updatedTimeEnabled: (enabled?: boolean) => {
            return `${enabled ? 'enabled' : 'disabled'} time tracking`;
        },

        updatedTimeRate: (newRate?: string, oldRate?: string) => {
            return `changed hourly rate to "${newRate}" (previously "${oldRate}")`;
        },
        addedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `added "${prohibitedExpense}" to prohibited expenses`,
        removedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `removed "${prohibitedExpense}" from prohibited expenses`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `added the office location "${name}" (${address})`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `renamed the office location "${oldName}" to "${newName}"`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `changed the address of the office location "${name}" to "${newAddress}" (previously "${oldAddress}")`,
            setAsPrimary: ({name}: {name: string}) => `set the office location "${name}" as primary`,
            setCompanyAddressAsPrimary: 'set the company address as primary',
            removed: ({name}: {name: string}) => `removed the office location "${name}"`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `changed ${displayName}'s office location to ${officeLocation} (previously ${previousOfficeLocation})`,
            quotedName: ({name}: {name: string}) => `"${name}"`,
            companyAddress: 'the company address',
            primaryOffice: 'the primary office',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `set the default work arrangement to ${arrangement}`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) =>
                `changed the default work arrangement to ${arrangement} (previously ${previousArrangement})`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) => `changed exclude commutes to a fixed distance per claim (previously ${previousMethod})`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) => `changed exclude commutes to calculate by home and office (previously ${previousMethod})`,
            previousMethod: {
                disabled: 'do not exclude commutes',
                fixedDistance: 'fixed distance per claim',
                homeAndOffice: 'home and office',
            },
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `set fixed distance exclusion to ${formattedDistance} per claim`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `changed fixed distance exclusion to ${formattedNewDistance} per claim (previously ${formattedOldDistance})`,
            disabled: 'disabled exclude commutes for distance rates',
        },
        // @context Workspace change log entry shown right after the admin's name (e.g. "Jane turned on travel booking for Sam"). Keep the admin as the subject of an active past-tense verb, and make the "on" and "off" versions identical apart from the verb.
        updatedMemberTravelAccess: ({displayName, canUseTravel}: {displayName: string; canUseTravel: boolean}) =>
            canUseTravel ? `turned on travel booking for ${displayName}` : `turned off travel booking for ${displayName}`,
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `changed ${displayName}'s work arrangement to ${newArrangement} (previously ${oldArrangement})`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `changed the default work arrangement to ${newArrangement} (previously ${oldArrangement})`,
        updatedReimbursementChoice: (newReimbursementChoice: string, oldReimbursementChoice: string) =>
            `changed reimbursement method to "${newReimbursementChoice}" (previously "${oldReimbursementChoice}")`,

        setAutoJoin: ({enabled}: {enabled: boolean}) => `${enabled ? 'enabled' : 'disabled'} pre-approval of workspace join requests`,
        updatedDefaultTitle: (newDefaultTitle: string, oldDefaultTitle: string) => `changed custom report name formula to "${newDefaultTitle}" (previously "${oldDefaultTitle}")`,

        updatedOwnership: (oldOwnerEmail: string, oldOwnerName: string, policyName: string) => `took over ownership of ${policyName} from ${oldOwnerName} (${oldOwnerEmail})`,
        updatedAutoHarvesting: (enabled: boolean) => `${enabled ? 'enabled' : 'disabled'} submissions`,

        // This function requires 11 params to match the budget notification data model; reducing further would hurt readability
        // eslint-disable-next-line @typescript-eslint/max-params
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
            `Heads up! This workspace has a ${budgetFrequency} budget of "${budgetAmount}" for the ${budgetTypeForNotificationMessage} "${budgetName}". ${userEmail} is currently at ${approvedReimbursedClosedSpend}, which is over ${thresholdPercentage}% of the budget. There's also ${awaitingApprovalSpend} awaiting approval, and ${unsubmittedSpend} that hasn't been submitted yet, for a total of ${totalSpend}.${summaryLink ? ` <a href="${summaryLink}">Here's a report</a> with all those expenses for your records!` : ''}`,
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
            `Heads up! This workspace has a ${budgetFrequency} budget of "${budgetAmount}" for the ${budgetTypeForNotificationMessage} "${budgetName}". You're currently at ${approvedReimbursedClosedSpend}, which is over ${thresholdPercentage}% of the budget. There's also ${awaitingApprovalSpend} awaiting approval, and ${unsubmittedSpend} that hasn't been submitted yet, for a total of ${totalSpend}. ${summaryLink ? `<a href="${summaryLink}">Here's a report</a> with all those expenses for your records!` : ''}`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? 'enabled' : 'disabled'} categories`;
                case 'tags':
                    return `${enabled ? 'enabled' : 'disabled'} tags`;
                case 'workflows':
                    return `${enabled ? 'enabled' : 'disabled'} workflows`;
                case 'distance rates':
                    return `${enabled ? 'enabled' : 'disabled'} distance rates`;
                case 'accounting':
                    return `${enabled ? 'enabled' : 'disabled'} accounting`;
                case 'Expensify Cards':
                    return `${enabled ? 'enabled' : 'disabled'} Expensify Cards`;
                // Workspace history from before the feature was renamed calls it 'travel invoicing'
                case 'travel invoicing':
                case 'consolidated travel billing':
                    return `${enabled ? 'enabled' : 'disabled'} Consolidated Travel Billing`;
                case 'company cards':
                    return `${enabled ? 'enabled' : 'disabled'} company cards`;
                case 'invoicing':
                    return `${enabled ? 'enabled' : 'disabled'} invoicing`;
                case 'per diem':
                    return `${enabled ? 'enabled' : 'disabled'} per diem`;
                case 'receipt partners':
                    return `${enabled ? 'enabled' : 'disabled'} receipt partners`;
                case 'rules':
                    return `${enabled ? 'enabled' : 'disabled'} rules`;
                case 'tax tracking':
                    return `${enabled ? 'enabled' : 'disabled'} tax tracking`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? 'turned on' : 'turned off'} require GPS or map entry for distance rates`;
                default:
                    return `${enabled ? 'enabled' : 'disabled'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `${enabled ? 'enabled' : 'disabled'} attendee tracking`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `${enabled ? 'enabled' : 'disabled'} the company card purchases requirement`,
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? 'enabled' : 'disabled'} automatic categorization of new expenses`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? 'enabled' : 'disabled'} the expense categorization requirement`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? 'enabled' : 'disabled'} the expense tagging requirement`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `updated the currency conversion fee setting to "${preferenceLabel}"`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? 'enabled' : 'disabled'} auto-pay approved reports`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `set the auto-pay approved reports threshold to "${newLimit}"`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) =>
            `changed the auto-pay approved reports threshold to "${newLimit}" (previously "${oldLimit}")`,
        removedAutoPayApprovedReportsLimit: 'removed the auto-pay approved reports threshold',
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `changed the "${categoryName}" category default tax rate to "${newTax}" (previously "${oldTax}")`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `changed the default spend category for "${mccGroupName}" to "${newCategory}" (previously "${oldCategory}")`,
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover ? `changed the default approver to ${newApprover} (previously ${previousApprover})` : `changed the default approver to ${newApprover}`,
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
            let text = `changed the approval workflow for ${members} to submit reports to ${approver}`;
            if (wasDefaultApprover && previousApprover) {
                text += ` (previously default approver ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += ' (previously default approver)';
            } else if (previousApprover) {
                text += ` (previously ${previousApprover})`;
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
                ? `changed the approval workflow for ${members} to submit reports to the default approver ${approver}`
                : `changed the approval workflow for ${members} to submit reports to the default approver`;
            if (wasDefaultApprover && previousApprover) {
                text += ` (previously default approver ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += ' (previously default approver)';
            } else if (previousApprover) {
                text += ` (previously ${previousApprover})`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `changed the approval workflow for ${approver} to forward approved reports to ${forwardsTo} (previously forwarded to ${previousForwardsTo})`
                : `changed the approval workflow for ${approver} to forward approved reports to ${forwardsTo} (previously final approved reports)`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `changed the approval workflow for ${approver} to stop forwarding approved reports (previously forwarded to ${previousForwardsTo})`
                : `changed the approval workflow for ${approver} to stop forwarding approved reports`,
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
                ? `changed the approval workflow for ${member} to forward reports over ${limit} to ${approver}`
                : `set the approval workflow for ${member} to forward reports over ${limit} to ${approver}`;
            if (previousApprover && previousLimit) {
                text += ` (previously forwarded reports over ${previousLimit} to ${previousApprover})`;
            } else if (previousApprover) {
                text += ` (previously forwarded to ${previousApprover})`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `changed the approval workflow for ${member} to stop forwarding reports over ${previousLimit} (previously forwarded to ${previousApprover})`
                : `changed the approval workflow for ${member} to stop forwarding reports over ${previousLimit}`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `changed the approval workflow for ${member} to forward reports over ${limit} (previously ${previousLimit})`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `changed the invoice company name to "${newValue}" (previously "${oldValue}")` : `set the invoice company name to "${newValue}"`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `changed the invoice company website to "${newValue}" (previously "${oldValue}")` : `set the invoice company website to "${newValue}"`,
        changedReimburser: (newReimburser: string, previousReimburser?: string) =>
            previousReimburser ? `changed the authorized payer to "${newReimburser}" (previously "${previousReimburser}")` : `changed the authorized payer to "${newReimburser}"`,
        updateReimbursementEnabled: (enabled: boolean) => `${enabled ? 'enabled' : 'disabled'} reimbursements`,
        updateCustomTaxName: (oldName: string, newName: string) => `changed the custom tax name to "${newName}" (previously "${oldName}")`,
        updateCurrencyDefaultTax: (oldName: string, newName: string) => `changed the workspace currency default tax rate to "${newName}" (previously "${oldName}")`,
        updateForeignCurrencyDefaultTax: (oldName: string, newName: string) => `changed the foreign currency default tax rate to "${newName}" (previously "${oldName}")`,
        addTax: (taxName: string) => `added the tax "${taxName}"`,
        deleteTax: (taxName: string) => `removed the tax "${taxName}"`,
        updateTax: (oldValue?: string | boolean | number, taxName?: string, updatedField?: string, newValue?: string | boolean | number) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `renamed the tax "${oldValue}" to "${newValue}"`;
                }
                case 'code': {
                    return `changed the tax code for "${taxName}" from "${oldValue}" to "${newValue}"`;
                }
                case 'rate': {
                    return `changed the tax rate for "${taxName}" from "${oldValue}" to "${newValue}"`;
                }
                case 'enabled': {
                    return `${oldValue ? 'disabled' : 'enabled'} the tax "${taxName}"`;
                }
                default: {
                    return '';
                }
            }
        },
        setReceiptRequiredAmount: (newValue: string) => `set receipt required amount to "${newValue}"`,
        changedReceiptRequiredAmount: (oldValue: string, newValue: string) => `changed receipt required amount to "${newValue}" (previously "${oldValue}")`,
        removedReceiptRequiredAmount: (oldValue: string) => `removed receipt required amount (previously "${oldValue}")`,
        setItemizedReceiptRequiredAmount: (newValue: string) => `set itemized receipt required amount to "${newValue}"`,
        changedItemizedReceiptRequiredAmount: (oldValue: string, newValue: string) => `changed itemized receipt required amount to "${newValue}" (previously "${oldValue}")`,
        removedItemizedReceiptRequiredAmount: (oldValue: string) => `removed itemized receipt required amount (previously "${oldValue}")`,
        setMaxExpenseAmount: (newValue: string) => `set max expense amount to "${newValue}"`,
        changedMaxExpenseAmount: (oldValue: string, newValue: string) => `changed max expense amount to "${newValue}" (previously "${oldValue}")`,
        removedMaxExpenseAmount: (oldValue: string) => `removed max expense amount (previously "${oldValue}")`,
        setMaxExpenseAge: (newValue: string) => `set max expense age to "${newValue}" days`,
        changedMaxExpenseAge: (oldValue: string, newValue: string) => `changed max expense age to "${newValue}" days (previously "${oldValue}")`,
        removedMaxExpenseAge: (oldValue: string) => `removed max expense age (previously "${oldValue}" days)`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `updated your display name to ${newName} (Previously "${oldName}"). <a href="${editProfileURL}">Edit in your profile</a>`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `copied overview from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `copied currency from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `copied members from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copied 1 report field from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copied ${count} report fields from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `copied accounting settings from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) => `copied receipt partner settings from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `copied HR settings from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copied 1 category from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copied ${count} categories from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copied 1 tag from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copied ${count} tags from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copied 1 tax rate from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copied ${count} tax rates from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) => `copied time tracking settings from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `copied workflows from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `copied rules from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copied 1 merchant rule from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copied ${count} merchant rules from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copied 1 distance rate from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copied ${count} distance rates from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copied 1 per diem rate from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copied ${count} per diem rates from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `copied invoice settings from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `copied travel settings from <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
        },
    },
    roomMembersPage: {
        memberNotFound: 'Member not found.',
        useInviteButton: 'To invite a new member to the chat, please use the invite button above.',
        notAuthorized: `You don't have access to this page. If you're trying to join this room, just ask a room member to add you. Something else? Reach out to ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `It looks like this room was archived. For questions, reach out to ${CONST.EMAIL.CONCIERGE}.`,
        removeMembersPrompt: ({memberName}: {memberName: string}) => ({
            one: `Are you sure you want to remove ${memberName} from the room?`,
            other: 'Are you sure you want to remove the selected members from the room?',
        }),
        error: {
            genericAdd: 'There was a problem adding this room member',
        },
    },
    newTaskPage: {
        assignTask: 'Assign task',
        assignMe: 'Assign to me',
        confirmTask: 'Confirm task',
        confirmError: 'Please enter a title and select a share destination',
        descriptionOptional: 'Description (optional)',
        pleaseEnterTaskName: 'Please enter a title',
        pleaseEnterTaskDestination: 'Please select where you want to share this task',
    },
    task: {
        task: 'Task',
        title: 'Title',
        description: 'Description',
        assignee: 'Assignee',
        completed: 'Completed',
        action: 'Complete',
        messages: {
            created: (title: string) => `task for ${title}`,
            completed: 'marked as complete',
            canceled: 'deleted task',
            reopened: 'marked as incomplete',
            error: "You don't have permission to take the requested action",
        },
        markAsComplete: 'Mark as complete',
        markAsIncomplete: 'Mark as incomplete',
        assigneeError: 'An error occurred while assigning this task. Please try another assignee.',
        genericCreateTaskFailureMessage: 'There was an error creating this task. Please try again later.',
        deleteTask: 'Delete task',
        deleteConfirmation: 'Are you sure you want to delete this task?',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `Support ticket, ${date}: ${customer} and ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `Hi, I'm ${supportRep}, and I'll work with you until this is fully resolved. If you've already shared details with us, I'll review them before responding so you don't need to repeat yourself. If this is a new issue, let me know what you need help with.`,
        checkboxTooltip: 'Your support rep will check this when it is resolved.',
        genericCreateSupportTicketFailureMessage: "We couldn't create this support ticket. Please dismiss this error and try again.",
        noSupportRepAvailable: 'No support reps are available right now. You can still message Concierge for help.',
        fallbackTitle: 'Support ticket',
        resolved: 'This support ticket is resolved.',
        surveyPrompt: 'How was your support experience?',
        great: 'Great',
        poor: 'Poor',
        reopenTicket: 'Reopen ticket',
    },
    statementPage: {
        title: (year: number | string, monthName: string) => `${monthName} ${year} statement`,
        notReadySubtitle: 'This statement will be ready after the month ends.',
    },
    keyboardShortcutsPage: {
        title: 'Keyboard shortcuts',
        subtitle: 'Save time with these handy keyboard shortcuts:',
        shortcuts: {
            openShortcutDialog: 'Opens the keyboard shortcuts dialog',
            markAllMessagesAsRead: 'Mark all messages as read',
            escape: 'Escape dialogs',
            search: 'Open search dialog',
            newChat: 'New chat screen',
            copy: 'Copy comment',
            openDebug: 'Open testing preferences dialog',
            expenseReportSearch: 'Search expense reports',
            goToWorkspace: "Go to the current report's workspace",
        },
    },
    guides: {
        screenShare: 'Screen share',
        screenShareRequest: 'Expensify is inviting you to a screen share',
    },
    search: {
        trip: {
            tripName: 'Trip name',
            traveler: 'Traveler',
            status: {
                upcoming: 'Upcoming',
                done: 'Done',
                canceled: 'Canceled',
                outstanding: 'Outstanding',
                rejected: 'Rejected',
            },
        },
        tabs: {
            expenseReports: 'Expense reports',
            reports: 'Reports',
            myReports: 'My reports',
            expenses: 'Expenses',
            myExpenses: 'My expenses',
            submit: 'Drafts',
            approve: 'Needs approval',
            pay: 'Ready to pay',
            rejected: 'Rejected',
            held: 'Held',
            accounting: 'Accounting',
            monthEndClose: 'Month end close',
            exceptions: 'Exceptions',
            missingReceipt: 'Missing receipt',
            missingCoding: 'Missing coding',
            audit: 'Audit',
            outOfPolicy: 'Out of policy',
            export: 'Awaiting export',
            unapprovedCash: 'Cash accruals',
            unapprovedCard: 'Card accruals',
            statements: 'Card statements',
            reconciliation: 'Bank reconciliation',
            insights: 'Insights',
            topSpenders: 'Top spenders',
            topCategories: 'Top categories',
            topMerchants: 'Top merchants',
            topTags: 'Top tags',
            violationsBySubmitter: 'Violations by submitter',
            travel: 'Travel',
            trips: 'Trips',
            invoices: 'Invoices',
        },
        resultsAreLimited: 'Search results are limited.',
        viewResults: 'View results',
        applyFilters: 'Apply filters',
        appliedFilters: 'Applied filters',
        resetFilters: 'Reset filters',
        searchResults: {
            tooManyKeywords: `Your search has too many keywords. Use ${CONST.SEARCH.MAX_KEYWORD_TOKENS} or fewer keywords and try again.`,
            unsupportedGrouping: "This search doesn't support grouping or chart views. Remove the grouping and use table view.",
            invalidReportID: 'Enter a valid report ID. To find unreported expenses, use status:unreported.',
            unsupportedFilter: `The "is:" filter isn't supported for this search. To find unreported expenses, use status:unreported.`,
            unsupportedFilterForType: "One or more filters aren't supported for this search.",
            emptyResults: {
                title: 'Nothing to show',
                subtitle: `Try adjusting your search criteria or creating something with the + button.`,
            },
            emptyExpenseResults: {
                title: 'No expenses yet',
                subtitle: 'Create an expense or take a test drive of Expensify to learn more.',
                subtitleWithOnlyCreateButton: 'Use the green button below to create an expense.',
            },
            emptyReportResults: {
                title: 'No reports yet',
                subtitle: 'Create a report or take a test drive of Expensify to learn more.',
                subtitleWithOnlyCreateButton: 'Use the green button below to create a report.',
            },
            emptyInvoiceResults: {
                title: 'No invoices yet',
                subtitle: 'Send an invoice or take a test drive of Expensify to learn more.',
                subtitleWithOnlyCreateButton: 'Use the green button below to send an invoice.',
                subtitleCannotSend: 'You need a workspace with Invoices enabled to send invoices.',
                subtitleCannotSendWithTestDrive: 'You need a workspace with Invoices enabled to send invoices. Take a test drive of Expensify to learn more.',
            },
            emptyTripResults: {
                title: 'No trips yet',
                subtitle: 'Get started by booking your first trip below.',
                buttonText: 'Book a trip',
            },
            emptySubmitResults: {
                title: 'No expenses to submit',
                subtitle: "You're all clear. Take a victory lap!",
                buttonText: 'Create report',
            },
            emptyApproveResults: {
                title: 'No expenses to approve',
                subtitle: 'Zero expenses. Maximum chill. Well done!',
            },
            emptyPayResults: {
                title: 'No expenses to pay',
                subtitle: 'Congrats! You crossed the finish line.',
            },
            emptyBillsApproveResults: {
                title: 'No bills to approve',
                subtitle: 'Zero bills. Maximum chill. Well done!',
            },
            emptyBillsPayResults: {
                title: 'No bills to pay',
            },
            emptyExportResults: {
                title: 'No expenses to export',
                subtitle: 'Time to take it easy, nice work.',
            },
            emptyStatementsResults: {
                title: 'No expenses to display',
                subtitle: 'No results. Please try adjusting your filters.',
            },
            emptyViolationSnapshotResults: {
                subtitle: (formattedDate: string) => `Violations are only tracked from ${formattedDate} onwards. Try adjusting your date filters.`,
            },
            emptyUnapprovedResults: {
                title: 'No expenses to approve',
                subtitle: 'Zero expenses. Maximum chill. Well done!',
            },
            emptyMissingReceiptResults: {
                title: 'No missing receipts',
                subtitle: 'Every draft and outstanding card expense has a receipt.',
            },
            emptyMissingCodingResults: {
                title: 'No missing coding',
                subtitle: 'Every unreported, draft and outstanding expense has a category.',
            },
            emptyOutOfPolicyResults: {
                title: 'No out of policy expenses',
                subtitle: 'No expenses were approved with a policy violation in the last 30 days.',
            },
            staleResults: {
                title: 'Refresh needed',
                subtitle: 'This page is out of date, refresh to see the latest',
                buttonText: 'Refresh',
            },
        },
        columns: 'Columns',
        editColumns: 'Edit columns',
        resetColumns: 'Reset columns',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `${columnName} column options`,
            sortAscending: 'Sort ascending',
            sortDescending: 'Sort descending',
            pinLeft: 'Pin left',
            pinRight: 'Pin right',
            unpin: 'Unpin',
            hideColumn: 'Hide column',
            resetColumnSizes: 'Reset column sizes',
        },
        groupColumns: 'Group columns',
        expenseColumns: 'Expense Columns',
        saveView: 'Save view',
        saveEdits: {
            title: 'Save edits',
            prompt: ({name}: {name: string}) => `Update changes to "${name}" or create a new one?`,
            createNew: 'Create new',
            updateExisting: 'Update existing',
        },
        deleteSavedSearch: 'Delete saved search',
        deleteSavedSearchConfirm: 'Are you sure you want to delete this search?',
        searchName: 'Search name',
        savedSearchesMenuItemTitle: 'Saved',
        savedSearchesEmptyState: {
            title: 'No saved views',
            subtitle: 'Filter your expenses or reports, then save the view to find it here.',
            goToExpenses: 'Go to expenses',
        },
        mySavedSearch: 'My expenses',
        urlCopied: 'URL copied',
        spendOverTime: 'Spend over time',
        periodSoFar: ({period}: {period: string}) => `${period} so far`,
        chartValueUnavailable: 'Unavailable',
        weekOf: ({date}: {date: string}) => `Week of ${date}`,
        groupedExpenses: 'grouped expenses',
        bulkActions: {
            editMultiple: 'Edit multiple',
            editMultipleTitle: 'Edit multiple expenses',
            editFinalizedExpensesTitle: 'Edit finalized expenses?',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `1 of the ${total} expenses you selected is on an approved or paid report. You’re about to edit a finalized expense. Are you sure?`,
                other: `${count} of the ${total} expenses you selected are on approved or paid reports. You’re about to edit finalized expenses. Are you sure?`,
            }),
            // cspell:disable
            editMultipleDescription: 'Changes will be set for all selected expenses and will override any previously set values.',
            approve: 'Approve',
            unapprove: 'Unapprove',
            unapproveExportedReportsWarning: ({count}: {count: number}) => ({
                one: '1 of these reports has already been exported to an accounting integration. Changing it may lead to data discrepancies. Are you sure you want to unapprove it?',
                other: `${count} of these reports have already been exported to an accounting integration. Changing them may lead to data discrepancies. Are you sure you want to unapprove them?`,
            }),
            unapproveMayIncludeExportedReportsWarning:
                'Some of these reports may have already been exported to an accounting integration. Changing them may lead to data discrepancies. Are you sure you want to unapprove them?',
            pay: 'Pay',
            delete: 'Delete',
            hold: 'Hold',
            unhold: 'Remove hold',
            reject: 'Reject',
            duplicateExpense: () => ({
                one: 'Duplicate expense',
                other: 'Duplicate expenses',
            }),
            duplicateReport: () => ({
                one: 'Duplicate report',
                other: 'Duplicate reports',
            }),
            undelete: 'Undelete',
            noOptionsAvailable: 'No options available for the selected group of expenses.',
        },
        expensifyCardStatementPDF: {
            title: 'Download statement',
            oneFeedAtATime: 'Please select settlements from one Expensify Card feed at a time.',
        },
        filtersHeader: 'Filters',
        filters: {
            requiredWithViolationFilter: 'Required with violation filter',
            notAvailableWithViolationFilter: 'Not available with violation filter',
            excludedViolations: 'Exclude violations',
            date: {
                before: (date?: string) => `Before ${date ?? ''}`,
                after: (date?: string) => `After ${date ?? ''}`,
                on: (date?: string) => `On ${date ?? ''}`,
                customDate: 'Custom date',
                customDay: 'Custom day',
                customRange: 'Custom range',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: 'Never',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: 'Last month',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: 'This month',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: 'This year',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: 'Last 12 months',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: 'This week',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: 'Last week',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: 'This quarter',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: 'Last quarter',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: 'This year',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: 'Last year',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: 'Last 30 days',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: 'Last 90 days',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: 'Last 6 months',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: 'Last statement',
                },
            },
            describeSearch: {
                title: 'Describe your search',
                description: "Describe what expenses you want to see, and we'll apply the right filters automatically.",
                inputLabel: 'Describe your search',
                buttonText: 'Apply',
            },
            status: 'Status',
            keyword: 'Keyword',
            keywords: 'Keywords',
            limit: 'Limit',
            limitDescription: 'Set a limit for the results of your search.',
            currency: 'Currency',
            completed: 'Completed',
            amount: {
                lessThan: (amount?: string) => `Less than ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `Less than or equal to ${amount ?? ''}`,
                greaterThan: (amount?: string) => `Greater than ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `Greater than or equal to ${amount ?? ''}`,
                between: (greaterThan?: string, lessThan?: string) => {
                    if (greaterThan && lessThan) {
                        return `Between ${greaterThan} and ${lessThan}`;
                    }
                    return 'Between';
                },
                equalTo: (amount?: string) => `Equal to ${amount ?? ''}`,
            },
            merchant: {
                matchType: 'Match type',
                contains: (merchant?: string) => (merchant ? `Contains "${merchant}"` : 'Contains'),
                equalTo: (merchant?: string) => (merchant ? `Equal to "${merchant}"` : 'Equal to'),
            },
            card: {
                expensify: 'Expensify',
                travelBilling: 'Consolidated Travel Billing',
                individualCards: 'Individual cards',
                closedCards: 'Closed cards',
                cardFeeds: 'Card feeds',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}: {cardFeedBankName: string; cardFeedLabel?: string}) =>
                    `All ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}: {cardFeedLabel?: string}) => `All CSV Imported Cards${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
            },
            bankAccount: {
                banks: 'Bank accounts',
                closedBankAccounts: 'Closed bank accounts',
            },
            workspace: {
                active: 'Active',
                archived: 'Archived',
                selectAll: 'Select all',
            },
            reportField: (name: string, value: string) => `${name} is ${value}`,
            current: 'Current',
            past: 'Past',
            submitted: 'Submitted',
            approved: 'Approved',
            anyApproval: 'Any approval',
            anySubmission: 'Any submission',
            firstApprover: 'First approver',
            firstApproved: 'First approved',
            paidBy: 'Paid by',
            paid: 'Paid',
            exported: 'Exported',
            exportFailed: 'Export failed',
            posted: 'Posted',
            created: 'Created',
            createdDate: 'Created date',
            withdrawn: 'Withdrawn',
            billable: 'Billable',
            rejected: 'Rejected',
            held: 'Held',
            searchFilters: 'Search filters',
            noFiltersSelected: 'No filters selected',
            reimbursable: 'Reimbursable',
            purchaseCurrency: 'Purchase currency',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: 'Ascending',
                [CONST.SEARCH.SORT_ORDER.DESC]: 'Descending',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: 'From',
                [CONST.SEARCH.GROUP_BY.CARD]: 'Card',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Withdrawal ID',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Category',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Merchant',
                [CONST.SEARCH.GROUP_BY.TAG]: 'Tag',
                [CONST.SEARCH.GROUP_BY.DAY]: 'Day',
                [CONST.SEARCH.GROUP_BY.MONTH]: 'Month',
                [CONST.SEARCH.GROUP_BY.WEEK]: 'Week',
                [CONST.SEARCH.GROUP_BY.YEAR]: 'Year',
                [CONST.SEARCH.GROUP_BY.QUARTER]: 'Quarter',
                [CONST.SEARCH.GROUP_BY.APPROVER]: 'Approver',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Violation',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Paid by',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Workflow stage',
                [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Handled by',
            },
            feed: 'Feed',
            transactionStatus: {
                label: 'Transaction status',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: 'Pending',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: 'Posted',
                hint: 'Only applies to card transactions.',
            },
            travelType: {
                label: 'Travel type',
                [CONST.SEARCH.TRAVEL_TYPE.FLIGHT]: 'Flight',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL]: 'Hotel',
                [CONST.SEARCH.TRAVEL_TYPE.CAR]: 'Car rental',
                [CONST.SEARCH.TRAVEL_TYPE.TRAIN]: 'Rail',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL_BLOCK]: 'Hotel block',
            },
            travelPlatform: {
                label: 'Travel platform',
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
                [CONST.SEARCH.TRAVEL_PLATFORM.OTHER]: 'Other',
            },
            approvalChange: {
                label: 'Approval change',
                [CONST.SEARCH.APPROVAL_CHANGE.BYPASS]: 'Bypass',
                [CONST.SEARCH.APPROVAL_CHANGE.ADD]: 'Add',
                [CONST.SEARCH.APPROVAL_CHANGE.REASSIGN]: 'Reassign',
                [CONST.SEARCH.APPROVAL_CHANGE.NONE]: 'None',
            },
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Expensify Card',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: 'Reimbursement',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: 'Consolidated Travel Billing',
            },
            is: 'Is',
            has: {
                submittedViolation: 'Submitted violation',
                approvedViolation: 'Approved violation',
            },
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: 'Submit',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: 'Approve',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: 'Pay',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: 'Export',
            },
            filterType: {
                label: 'Filter type',
                has: {
                    positive: 'has',
                    negative: "doesn't have",
                },
                is: {
                    positive: 'is',
                    negative: 'is not',
                },
            },
        },
        display: {
            label: 'Display',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `Display (${count})` : 'Display'),
            sortBy: 'Sort by',
            sortOrder: 'Sort order',
            groupBy: 'Group by',
            limitResults: 'Limit results',
        },
        has: 'Has',
        view: {
            label: 'View',
            table: 'Table',
            bar: 'Bar',
            line: 'Line',
            pie: 'Pie',
        },
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: 'From',
            [CONST.SEARCH.GROUP_BY.CARD]: 'Cards',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Exports',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categories',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Merchants',
            [CONST.SEARCH.GROUP_BY.TAG]: 'Tags',
            [CONST.SEARCH.GROUP_BY.DAY]: 'Days',
            [CONST.SEARCH.GROUP_BY.MONTH]: 'Months',
            [CONST.SEARCH.GROUP_BY.WEEK]: 'Weeks',
            [CONST.SEARCH.GROUP_BY.YEAR]: 'Years',
            [CONST.SEARCH.GROUP_BY.QUARTER]: 'Quarters',
            [CONST.SEARCH.GROUP_BY.APPROVER]: 'Approvers',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Violations',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Payers',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Workflow stages',
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Handled by',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'Submitted',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'Approved',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'Paid',
        },
        moneyRequestReport: {
            emptyStateTitle: 'No expenses yet',
            accessPlaceHolder: 'Open for details',
        },
        noCategory: 'No category',
        noMerchant: 'No merchant',
        noTag: 'No tag',
        noVendor: 'No vendor',
        expenseType: 'Expense type',
        receiptType: 'Receipt type',
        violation: 'Violation',
        receiptTypeValues: {
            ereceipt: 'eReceipt',
            itemized: 'Itemized',
            hotel: 'Hotel',
        },
        withdrawalType: 'Withdrawal type',
        recentSearches: 'Recent searches',
        recentChats: 'Recent chats',
        serverResults: 'Search results',
        searchIn: 'Search in',
        askConcierge: (message: string) => `Ask Concierge “${message}”`,
        goTo: ({destination}: {destination: string}) => `Go to ${destination}`,
        searchPlaceholder: 'Search for something...',
        suggestions: 'Suggestions',
        suggestionsAvailable: ({count}: {count: number}, query = '') => ({
            one: `Suggestions available${query ? ` for ${query}` : ''}. ${count} result.`,
            other: (resultCount: number) => `Suggestions available${query ? ` for ${query}` : ''}. ${resultCount} results.`,
        }),
        exportSearchResults: {
            title: 'Create export',
            description: "Whoa, that's a lot of items! We'll bundle them up, and Concierge will send you a file shortly.",
        },
        exportedTo: 'Exported to',
        // @context Screen reader label for an accounting integration destination. The name is a product name such as NetSuite.
        exportIntegrationAccessibilityLabel: (name: string) => `${name}, integration`,
        // @context Screen reader label for a saved CSV export template. “Export template” is the noun for a reusable file format, never an instruction to export a template.
        exportTemplateAccessibilityLabel: (name: string) => `${name}, export template`,
        // @context Shown in place of the selection's count and total while the selected groups can't be counted, because one expense can sit in several of them.
        groupsSelected: () => ({
            one: '1 group selected',
            other: (count: number) => `${count} groups selected`,
        }),
        exportAll: {
            selectAllMatchingItems: 'Select all matching items',
            allMatchingItemsSelected: 'All matching items selected',
            selectAllOnThisPage: 'Select all on this page',
        },
        errors: {
            pleaseSelectDatesForBothFromAndTo: 'Please select dates for both From and To',
        },
        mergeReports: {
            title: 'Merge reports',
            description: 'Select the report to keep. All expenses will be moved into it and the other reports will be deleted.',
            exportedWarning: 'One or more selected reports have already been exported to an accounting integration. Merging them may cause duplicate data if they are exported again.',
            reportFieldsMismatch: '<strong>These reports have different report field values.</strong> To merge them, make the report fields match on each report first.',
            tooManyReports: `You can merge up to ${CONST.REPORT.MAX_REPORTS_TO_MERGE} reports at a time. Please select fewer reports.`,
            listPage: {
                noEligibleReportsFound: 'No eligible reports found',
                noEligibleReportsFoundSubtitle: "You don't have any reports that can be merged.",
            },
        },
        mergeReportsSuggestion: {
            title: 'Merge these reports instead?',
            description: "You're moving all the expenses from this report to another one. Merging does it in one step.",
            findMergeReports: 'Next time, go to Spend > Reports, select both reports, and choose Merge reports.',
            deletesEmptyReport: 'Merging also deletes the empty report.',
            justMove: 'Just move',
            mergeReports: 'Merge reports',
            destinationUnavailableTitle: 'Report unavailable',
            destinationUnavailableDescription: 'The selected report is no longer available. Choose another report to move your expenses.',
            mergeBlockedTitle: "Couldn't merge reports",
            mergeBlockedDescription: 'The reports or expense selection changed, so these reports can no longer be merged.',
        },
    },
    genericErrorPage: {
        title: 'Uh-oh, something went wrong!',
        body: {
            helpTextMobile: 'Please close and reopen the app, or switch to',
            helpTextWeb: 'web.',
            helpTextConcierge: 'If the problem persists, reach out to',
        },
        refresh: 'Refresh',
    },
    fileDownload: {
        inProgress: 'Download in progress...',
        success: {
            title: 'Downloaded!',
            message: 'Attachment successfully downloaded!',
            open: 'Open',
            qrMessage: 'Check your photos or downloads folder for a copy of your QR code. Protip: Add it to a presentation for your audience to scan and connect with you directly.',
        },
        generalError: {
            title: 'Attachment error',
            message: "Attachment can't be downloaded",
        },
        permissionError: {
            title: 'Storage access',
            message: "Expensify can't save attachments without storage access. Tap settings to update permissions.",
        },
    },
    settlement: {
        status: {
            pending: 'Pending',
            cleared: 'Cleared',
            failed: 'Failed',
            never: 'Never',
            cashBack: 'Cash back',
        },
        failedError: ({link}: {link: string}) => `We'll retry this settlement when you <a href="${link}">unlock your account</a>.`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • Withdrawal ID: ${withdrawalID}`,
    },
    paidStatus: {
        markedAsPaid: 'Marked as paid',
        withdrawing: 'Withdrawing',
        confirmed: 'Confirmed',
    },
    reportLayout: {
        switchToTableView: 'Switch to table view',
        switchToExpenseView: 'Switch to expense view',
        reportLayout: 'Report layout',
        groupByLabel: 'Group by:',
        selectGroupByOption: 'Select how to group report expenses',
        uncategorized: 'Uncategorized',
        noTag: 'No tag',
        selectGroup: ({groupName}: {groupName: string}) => `Select all expenses in ${groupName}`,
        groupBy: {
            category: 'Category',
            tag: 'Tag',
        },
    },
    report: {
        newReport: {
            createExpense: 'Create expense',
            createReport: 'Create report',
            chooseWorkspace: 'Choose a workspace for this report.',
            emptyReportConfirmationTitle: 'You already have an empty report',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) =>
                `Are you sure you want to create another report in ${workspaceName}? You can access your empty reports in`,
            emptyReportConfirmationDontShowAgain: "Don't show me this again",
            genericWorkspaceName: 'this workspace',
        },
        genericCreateReportFailureMessage: 'Unexpected error creating this chat. Please try again later.',
        genericAddCommentFailureMessage: 'Unexpected error posting the comment. Please try again later.',
        genericUpdateReportFieldFailureMessage: 'Unexpected error updating the field. Please try again later.',
        genericUpdateReportNameEditFailureMessage: 'Unexpected error renaming the report. Please try again later.',
        noActivityYet: 'No activity yet',
        collapsedSystemMessages: () => ({
            one: 'show 1 update',
            other: (count: number) => `show ${count} updates`,
        }),
        connectionSettings: 'Connection Settings',
        actions: {
            type: {
                changeField: (oldValue: string | undefined, newValue: string, fieldName: string) => `changed ${fieldName} to "${newValue}" (previously "${oldValue}")`,
                changeFieldEmpty: (newValue: string, fieldName: string) => `set ${fieldName} to "${newValue}"`,
                changeFieldRemoved: (oldValue: string, fieldName: string) => `removed ${fieldName} (previously "${oldValue}")`,
                changeFieldCleared: (fieldName: string) => `removed ${fieldName}`,
                changeReportPolicy: (toPolicyName: string, fromPolicyName?: string) => {
                    if (!toPolicyName) {
                        return `changed the workspace${fromPolicyName ? ` (previously ${fromPolicyName})` : ''}`;
                    }
                    return `changed the workspace to ${toPolicyName}${fromPolicyName ? ` (previously ${fromPolicyName})` : ''}`;
                },
                changeType: (oldType: string, newType: string) => `changed type from ${oldType} to ${newType}`,
                exportedToCSV: `exported to CSV`,
                exportedToIntegration: {
                    automatic: (label: string) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `exported to ${translatedLabel}`;
                    },
                    automaticActionOne: (label: string) => `exported to ${label} via`,
                    automaticActionTwo: 'accounting settings',
                    manual: (label: string) => `marked this report as manually exported to ${label}.`,
                    automaticActionThree: 'and successfully created a record for',
                    automaticActionThreeExistingRecord: 'and found the existing record for',
                    reimburseableLink: 'out-of-pocket expenses',
                    nonReimbursableLink: 'company card expenses',
                    travelCardLink: 'travel card expenses',
                    viewBill: 'View bill',
                    pending: (label: string) => `started exporting this report to ${label}...`,
                },
                integrationsMessage: (errorMessage: string, label: string, linkText?: string, linkURL?: string) =>
                    `failed to export this report to ${label} ("${errorMessage}${linkText ? ` <a href="${linkURL}">${linkText}</a>` : ''}")`,
                managerAttachReceipt: `added a receipt`,
                managerDetachReceipt: `removed a receipt`,
                markedReimbursed: (amount: string, currency: string) => `paid ${currency}${amount} elsewhere`,
                markedReimbursedFromIntegration: (amount: string, currency: string) => `paid ${currency}${amount} via integration`,
                outdatedBankAccount: `couldn’t process the payment due to a problem with the payer’s bank account`,
                reimbursementACHBounceDefault: `couldn't process the payment due to an incorrect routing/account number or closed account`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `couldn't process the payment: ${returnReason}`,
                reimbursementACHCancelled: `canceled the payment`,
                reimbursementAccountChanged: `couldn’t process the payment, as the payer changed bank accounts`,
                reimbursementDelayed: `Processed the payment but it’s delayed by 1-2 more business days.`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `Funds are now expected to arrive by ${expectedDate}.`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `Great news, funds are now expected to arrive by ${expectedDate}.`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `Funds arrived on ${arrivalDate}.`,
                reimbursementArrivedWithoutDate: 'Funds arrived.',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `Payment failed: ${reason}. Funds will most likely return, though payment may still complete late. Look for another update. Chat with <concierge-link>Concierge</concierge-link>.`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: "the recipient's bank rejected it",
                    wrongAccountNumber: 'incorrect account number',
                    wrongAccountDetails: 'incorrect account number or bank code',
                    wrongBankCode: 'incorrect bank code',
                    wrongBranchCode: 'incorrect branch code',
                    wrongAccountType: 'incorrect account type',
                    wrongCardNumber: 'incorrect card number',
                    wrongCardType: "the recipient's bank doesn't accept this card type",
                    wrongName: "the account holder name doesn't match",
                    wrongPhoneNumber: 'incorrect recipient phone number',
                    wrongIdNumber: 'incorrect recipient ID number',
                    wrongRutNumber: 'incorrect recipient tax ID',
                    taxIdNotMatching: "the tax ID doesn't match the recipient's name",
                    wrongCurrency: 'the recipient account is in a different currency',
                    accountDoesNotExist: "the account doesn't exist at the recipient's bank",
                    externalIdentifierDetailsHaveChanged: "the recipient's bank details have changed",
                    accountClosed: 'the recipient account is closed',
                    accountFrozen: 'the recipient account is frozen',
                    accountBlocked: 'the recipient account is blocked',
                    accountLimitReached: 'the recipient account has reached a limit',
                    taxIdSuspended: "the recipient's tax ID is suspended",
                    cannotAcceptFrom3rdParty: "the recipient's bank doesn't accept third-party payments",
                    creditingAccountForbidden: "the recipient account can't be credited",
                    businessPaymentsForbidden: "the recipient account doesn't accept business payments",
                    returnRequestedByRecipient: 'the recipient asked for it to be returned',
                    fundsNotExpectedReturned: "the recipient's bank wasn't expecting it and returned it",
                    duplicateEntry: "the recipient's bank saw it as a duplicate payment",
                    mandateNotFilledIn: "the recipient didn't complete their bank's form in time",
                    requestForInformationExpired: 'a request for more information expired',
                    wrongReference: 'the payment reference was rejected',
                    wrongPaymentPurpose: 'the payment purpose was rejected',
                    senderRequestedToCancel: 'the payment was cancelled',
                    technicalIssue: 'a technical issue at our payments partner',
                    technicalIssueRetryable: 'a technical issue at our payments partner, which will retry',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Funds were returned to bank account ${bankAccountLastFour}. You can retry the payment.`,
                reimbursementRefundedWithoutBankAccount: 'Funds were returned. You can retry the payment.',
                reimbursementHeld: 'Payment on hold while our partner completes a review. Look for another update. Chat with <concierge-link>Concierge</concierge-link>.',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `Payment released, funds are expected to arrive by ${expectedDate}.`,
                reimbursementReleasedWithoutDate: 'Payment released.',
                selectedForRandomAudit: `randomly selected for review`,
                selectedForRandomAuditMarkdown: `[randomly selected](https://help.expensify.com/articles/expensify-classic/reports/Set-a-random-report-audit-schedule) for review`,
                share: (to: string) => `invited member ${to}`,
                unshare: (to: string) => `removed member ${to}`,
                stripePaid: (amount: string, currency: string) => `paid ${currency}${amount}`,
                takeControl: `took control`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `Open the Expensify mobile app to review your ${amountAndMerchantText ? `${amountAndMerchantText} ` : ''}transaction`;
                },
                actionableCardFraudTransactionApproval: (amount: string, merchant: string | undefined) => {
                    return `A transaction${merchant ? ` from ${merchant}` : ''}${amount ? ` (${amount})` : ''} has been declined due to fraud suspicion.`;
                },
                integrationSyncFailed: (label: string, errorMessage: string, workspaceAccountingLink?: string) =>
                    `there was a problem syncing with ${label}${errorMessage ? ` ("${errorMessage}")` : ''}. Please fix the issue in <a href="${workspaceAccountingLink}">workspace settings</a>.`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `(Repeated ${count} times.)`,
                exportFailed: ({count, workspaceAccountingLink}: {count: number; workspaceAccountingLink: string}) => ({
                    one: `1 report failed to export. Please fix the issue in <a href="${workspaceAccountingLink}">workspace settings</a>.`,
                    other: `${count} reports failed to export. Please fix the issue in <a href="${workspaceAccountingLink}">workspace settings</a>.`,
                }),
                reExportFailedReports: 'Re-export failed reports',
                reExportQueued: 'Retry queued',
                reportsAlreadyExporting: 'These reports were already being exported.',
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `The ${feedName} connection is broken. To restore card imports, <a href='${workspaceCompanyCardRoute}'>log into your bank</a>.`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `The ${feedName} connection has been broken for 30 days. <a href='${workspaceCompanyCardRoute}'>Log into your bank</a> to fix it or <a href='${workspaceCompanyCardSettingsRoute}'>remove the connection</a> if it's no longer in use. You won't lose any submitted expenses if you remove it.`,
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
                    let warningTime = 'soon';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = 'in one month';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = 'in two weeks';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = 'in one week';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute
                        ? `<a href='${workspaceCompanyCardRoute}'>Reconnect the card connection before consent expires</a>.`
                        : 'Reconnect the card connection before consent expires.';
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>, your ` : 'Your ';
                    return `${intro}<strong>${feedName}</strong> card connection will need renewed consent ${warningTime}. Transactions are still syncing now, but may stop importing if the connection isn't renewed. ${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `the Plaid connection to your business bank account is broken. Please <a href='${walletRoute}'>reconnect your bank account ${maskedAccountNumber}</a> so you can continue to use your Expensify Cards.`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR || role === CONST.POLICY.ROLE.APPROVE_ONLY || role === CONST.POLICY.ROLE.INTEGRATION_ADMIN ? 'an' : 'a';
                    return didJoinPolicy ? `${email} joined via the workspace invite link` : `added ${email} as ${article} ${translatedRole}`;
                },
                updateRole: (email: string, currentRole: string, newRole: string) => `updated the role of ${email} to ${newRole} (previously ${currentRole})`,
                updatedCustomField1: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `removed ${email}'s custom field 1 (previously "${previousValue}")`;
                    }

                    return !previousValue ? `added "${newValue}" to ${email}’s custom field 1` : `changed ${email}’s custom field 1 to "${newValue}" (previously "${previousValue}")`;
                },
                updatedCustomField2: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `removed ${email}'s custom field 2 (previously "${previousValue}")`;
                    }

                    return !previousValue ? `added "${newValue}" to ${email}’s custom field 2` : `changed ${email}’s custom field 2 to "${newValue}" (previously "${previousValue}")`;
                },
                leftWorkspace: (nameOrEmail: string) => `${nameOrEmail} left the workspace`,
                removeMember: (email: string, role: string) => `removed ${role} ${email}`,
                removedConnection: (connectionName: AllConnectionName) => `removed connection to ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                addedConnection: (connectionName: AllConnectionName) => `connected to ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: 'left the chat',
                leftTheChatWithName: (nameOrEmail: string) => `${nameOrEmail ? `${nameOrEmail}: ` : ''}left the chat`,
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `business bank account ${maskedBankAccountNumber} has been automatically locked due to an issue with either Reimbursement or Expensify Card settlement. Please fix the issue in your <a href="${linkURL}">workspace settings</a>.`,
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `Global Reimbursements was enabled by ${adminName} on the ${bankName ? `${bankName} ` : ''}account ending in ${lastFour}. Exact exchange rates and fees cannot be previewed prior to payment when cross-border reports are auto-paid. Review your <a href="${autoPaySettingsURL}">auto-pay settings</a> for more information on rates and fees.`,
            },
            error: {
                invalidCredentials: 'Invalid credentials, please check the configuration of your connection.',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}: {summary: string; count: number; date: string}) => ({
            one: `${summary} for 1 day until ${date}`,
            other: `${summary} for ${count} days until ${date}`,
        }),
        oooEventSummaryPartialDay: (summary: string, timePeriod: string, date: string) => `${summary} from ${timePeriod} on ${date}`,
        startTimer: 'Start Timer',
        stopTimer: (duration: string) => `Stop Timer (${duration})`,
        scheduleOOO: 'Schedule OOO',
        scheduleOOOTitle: 'Schedule Out of Office',
        date: 'Start date',
        endDate: 'End date',
        time: 'Time (use 24-hour format)',
        durationAmount: 'Duration',
        durationUnit: 'Unit',
        leaveType: 'Leave type',
        normalOOO: 'Normal OOO',
        reason: 'Reason',
        workingPercentage: 'Working percentage',
        dateRequired: 'Start date is required.',
        workingPercentageRequired: 'Working percentage is required.',
        endDateBeforeStart: 'End date cannot be before start date.',
        invalidTimeFormat: 'Please enter a valid 24-hour time (e.g., 14:30).',
        enterANumber: 'Please enter a number.',
        hour: 'hours',
        day: 'days',
        week: 'weeks',
        month: 'months',
    },
    footer: {
        features: 'Features',
        expenseManagement: 'Expense Management',
        spendManagement: 'Spend Management',
        expenseReports: 'Expense Reports',
        companyCreditCard: 'Company Credit Card',
        receiptScanningApp: 'Receipt Scanning App',
        billPay: 'Bill Pay',
        invoicing: 'Invoicing',
        CPACard: 'CPA Card',
        payroll: 'Payroll',
        travel: 'Travel',
        resources: 'Resources',
        expensifyApproved: 'ExpensifyApproved!',
        pressKit: 'Press Kit',
        support: 'Support',
        expensifyHelp: 'ExpensifyHelp',
        terms: 'Terms of Service',
        privacy: 'Privacy',
        learnMore: 'Learn More',
        aboutExpensify: 'About Expensify',
        blog: 'Blog',
        jobs: 'Jobs',
        expensifyOrg: 'Expensify.org',
        investorRelations: 'Investor Relations',
        getStarted: 'Get Started',
        createAccount: 'Create A New Account',
        logIn: 'Log In',
    },
    allStates: COMMON_CONST.STATES as States,
    allCountries: CONST.ALL_COUNTRIES as AllCountries,
    accessibilityHints: {
        navigateToChatsList: 'Navigate back to chats list',
        chatWelcomeMessage: 'Chat welcome message',
        // @context Screen reader label of the avatar at the top of a chat, which opens that chat's details page. chatName is the chat's name, such as a person, room or workspace.
        chatDetails: (chatName: string) => `${chatName} details`,
        // @context Screen reader label of the arrow half of a split button that opens more options for the main button. buttonText is the main button's text, such as Submit.
        moreButtonOptions: (buttonText: string) => `More options for ${buttonText}`,
        navigatesToChat: 'Navigates to a chat',
        newMessageLineIndicator: 'New message line indicator',
        chatMessage: 'Chat message',
        lastChatMessagePreview: 'Last chat message preview',
        workspaceName: 'Workspace name',
        chatUserDisplayNames: 'Chat member display names',
        scrollToNewestMessages: 'Scroll to newest messages',
        scrollToActionBadgeTarget: 'Scroll to action requiring attention',
        preStyledText: 'Pre-styled text',
        viewAttachment: 'View attachment',
        contextMenuAvailable: 'Context menu available. Press Shift+F10 to open.',
        contextMenuAvailableMacOS: 'Context menu available. Press VO-Shift-M to open.',
        contextMenuAvailableNative: 'Context menu available. Double-tap and hold to open.',
        selectAllFeatures: 'Select all features',
        selectAllTransactions: 'Select all transactions',
        selectAllItems: 'Select all items',
        openActionsMenu: 'Open actions menu',
        // @context Screen reader label of the + button in the Ask Concierge box on Home. It must differ from the floating + button's "Open actions menu" on the same screen.
        openConciergeActionsMenu: 'Open Concierge actions menu',
        // @context Screen reader label of a message input in a chat or in the Ask Concierge box, a noun. Its placeholder is an example prompt, so this names the input instead.
        message: 'Message',
        // @context Screen reader label of the input that edits an already sent chat message, so it differs from the main message input.
        editMessage: 'Edit message',
        // @context Screen reader label of the red dot that marks an error, such as next to a form error message, a noun.
        error: 'Error',
        selectAllCategories: 'Select all categories',
        selectAllDistanceRates: 'Select all distance rates',
        selectAllTags: 'Select all tags',
        selectAllTaxes: 'Select all taxes',
        selectAllPerDiemRates: 'Select all per diem rates',
        selectAllMembers: 'Select all members',
        selectAllValues: 'Select all values',
        selectAllRules: 'Select all rules',
    },
    parentReportAction: {
        deletedReport: 'Deleted report',
        deletedMessage: 'Deleted message',
        deletedExpense: 'Deleted expense',
        reversedTransaction: 'Reversed transaction',
        deletedTask: 'Deleted task',
        hiddenMessage: 'Hidden message',
    },
    threads: {
        thread: 'Thread',
        replies: 'Replies',
        reply: 'Reply',
        from: 'From',
        in: 'in',
        parentNavigationSummary: (reportName?: string, workspaceName?: string) => `From ${reportName}${workspaceName ? ` in ${workspaceName}` : ''}`,
    },
    qrCodes: {
        qrCode: 'QR code',
        copy: 'Copy URL',
        copied: 'Copied!',
    },
    moderation: {
        flagDescription: 'All flagged messages will be sent to a moderator for review.',
        chooseAReason: 'Choose a reason for flagging below:',
        spam: 'Spam',
        spamDescription: 'Unsolicited off-topic promotion',
        inconsiderate: 'Inconsiderate',
        inconsiderateDescription: 'Insulting or disrespectful phrasing, with questionable intentions',
        intimidation: 'Intimidation',
        intimidationDescription: 'Aggressively pursuing an agenda over valid objections',
        bullying: 'Bullying',
        bullyingDescription: 'Targeting an individual to obtain obedience',
        harassment: 'Harassment',
        harassmentDescription: 'Racist, misogynistic, or other broadly discriminatory behavior',
        assault: 'Assault',
        assaultDescription: 'Specifically targeted emotional attack with the intention of harm',
        flaggedContent: 'This message has been flagged as violating our community rules and the content has been hidden.',
        hideMessage: 'Hide message',
        revealMessage: 'Reveal message',
        levelOneResult: 'Sends anonymous warning and message is reported for review.',
        levelTwoResult: 'Message hidden from channel, plus anonymous warning and message is reported for review.',
        levelThreeResult: 'Message removed from channel plus anonymous warning and message is reported for review.',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: 'Invite to submit expenses',
        inviteToChat: 'Invite to chat only',
        nothing: 'Do nothing',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: 'Accept',
        decline: 'Decline',
    },
    actionableMentionTrackExpense: {
        submitToFriend: 'Submit to a friend',
        submitToEmployer: 'Submit to my employer',
        categorize: 'Categorize it',
        share: 'Share it with my accountant',
        nothing: 'Nothing for now',
    },
    teachersUnitePage: {
        teachersUnite: 'Teachers Unite',
        joinExpensifyOrg:
            'Join Expensify.org in eliminating injustice around the world. The current "Teachers Unite" campaign supports educators everywhere by splitting the costs of essential school supplies.',
        iKnowATeacher: 'I know a teacher',
        iAmATeacher: 'I am a teacher',
        personalKarma: {
            title: 'Enable Personal Karma',
            description: 'Donate $1 to Expensify.org for every $500 you spend each month',
            stopDonationsPrompt: 'Are you sure you want to stop donating to Expensify.org?',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: 'Excellent! Please share their information so we can get in touch with them.',
        introSchoolPrincipal: 'Intro to your school principal',
        schoolPrincipalVerifyExpense:
            'Expensify.org splits the cost of essential school supplies so that students from low-income households can have a better learning experience. Your principal will be asked to verify your expenses.',
        principalFirstName: 'Principal first name',
        principalLastName: 'Principal last name',
        principalWorkEmail: 'Principal work email',
        updateYourEmail: 'Update your email address',
        updateEmail: 'Update email address',
        schoolMailAsDefault: (contactMethodsRoute: string) =>
            `Before you move forward, please make sure to set your school email as your default contact method. You can do so in Settings > Profile > <a href="${contactMethodsRoute}">Contact methods</a>.`,
        error: {
            enterPhoneEmail: 'Enter a valid email or phone number',
            enterEmail: 'Enter an email',
            enterValidEmail: 'Enter a valid email',
            tryDifferentEmail: 'Please try a different email',
        },
    },
    cardTransactions: {
        notActivated: 'Not activated',
        outOfPocket: 'Reimbursable',
        companySpend: 'Non-reimbursable',
        personalCard: 'Personal card',
        companyCard: 'Company card',
        expensifyCard: 'Expensify Card',
        travelBilling: 'Consolidated Travel Billing',
        travelCard: 'Travel Card',
    },
    distance: {
        addStop: 'Add stop',
        address: 'Address',
        reuseRoute: 'Reuse route',
        reusePriorRoute: 'Reuse prior route',
        choosePreviousRoute: 'Choose a previous route below:',
        findARoute: 'Find a route',
        lastUsed: ({date}: {date: string}) => `Last used ${date}`,
        end: 'End',
        waypointDescription: {
            start: 'Start',
            stop: 'Stop',
        },
        mapPending: {
            title: 'Map pending',
            subtitle: 'The map will be generated when you go back online',
            onlineSubtitle: 'One moment while we set up the map',
            errorTitle: 'Map error',
            errorSubtitle: 'There was an error loading the map. Please try again.',
        },
        error: {
            selectSuggestedAddress: 'Please select a suggested address or use current location',
            mapOrGpsDistanceRequired: {
                title: 'Require GPS or map entry',
                description: 'This workspace requires either map-based or GPS-tracked distance expenses.',
            },
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `Original: ${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `Removed ${distance} commuter mile`,
                    other: `Removed ${distance} commuter miles`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `Removed ${distance} commuter kilometer`,
                    other: `Removed ${distance} commuter kilometers`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `Removed ${distance} commuter ${unit} based on ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">workspace distance settings</a>` : 'workspace distance settings'}.`,
        },
        odometer: {
            startReading: 'Start reading',
            endReading: 'End reading',
            startAndEndReadings: (startReading: string, endReading: string) => `Odometer start: ${startReading}, end: ${endReading}`,
            saveForLater: 'Save for later',
            totalDistance: 'Total distance',
            startTitle: 'Odometer start photo',
            endTitle: 'Odometer end photo',
            deleteOdometerPhoto: 'Delete odometer photo',
            deleteOdometerPhotoConfirmation: 'Are you sure you want to delete this odometer photo?',
            startMessageWeb: 'Add a photo of your odometer from the <strong>start</strong> of your trip. Drag a file here or choose one to upload.',
            endMessageWeb: 'Add a photo of your odometer from the <strong>end</strong> of your trip. Drag a file here or choose one to upload.',
            cameraAccessRequired: 'Camera access is required to take pictures.',
            snapPhotoStart: '<muted-text-label>Snap a photo of your odometer at the <strong>start</strong> of your trip.</muted-text-label>',
            snapPhotoEnd: '<muted-text-label>Snap a photo of your odometer at the <strong>end</strong> of your trip.</muted-text-label>',
        },
    },
    gps: {
        error: {
            failedToStart: 'Failed to start location tracking.',
            failedToGetPermissions: 'Failed to get required location permissions.',
        },
        trackingDistance: 'Tracking distance...',
        stopped: 'Stopped',
        start: 'Start',
        stop: 'Stop',
        save: 'Save',
        resume: 'Resume',
        discard: 'Discard',
        edit: 'Edit',
        editStop: 'Edit stop',
        totalDistance: 'Total distance',
        discardDistanceTrackingModal: {
            title: 'Discard distance tracking',
            prompt: "Are you sure? This will discard your current journey and can't be undone.",
            confirm: 'Discard distance tracking',
        },
        zeroDistanceTripModal: {
            title: "Can't create expense",
            prompt: "You can't create an expense with the same start and stop location.",
        },
        locationRequiredModal: {
            title: 'Location access required',
            prompt: 'Please allow location access in your device settings to start GPS distance tracking.',
            allow: 'Allow',
        },
        androidBackgroundLocationRequiredModal: {
            title: 'Background location access required',
            prompt: 'Please allow background location access in your device settings ("Allow all the time" option) to start GPS distance tracking.',
        },
        preciseLocationRequiredModal: {
            title: 'Precise location required',
            prompt: 'Please enable "precise location" in your device settings to start GPS distance tracking.',
        },
        desktop: {
            title: 'Track distance on your phone',
            subtitle: 'Log miles or kilometers automatically with GPS and turn trips into expenses instantly.',
            button: 'Download the app',
        },
        notification: {
            title: 'GPS tracking in progress',
            body: 'Go to the app to finish',
        },
        continueGpsTripModal: {
            title: 'Continue GPS trip recording?',
            prompt: 'Looks like the app closed during your last GPS trip. Would you like to continue recording from that trip?',
            confirm: 'Continue trip',
            cancel: 'View trip',
        },
        signOutWarningTripInProgress: {
            title: 'GPS tracking in progress',
            prompt: 'Are you sure you want to discard the trip and sign out?',
            confirm: 'Discard and sign out',
        },
        switchToODWarningTripInProgress: {
            title: 'GPS tracking in progress',
            prompt: 'Are you sure you want to stop GPS tracking and switch to Expensify Classic?',
            confirm: 'Stop and switch',
        },
        switchAccountWarningTripInProgress: {
            title: 'GPS tracking in progress',
            prompt: 'Are you sure you want to stop GPS tracking and switch accounts?',
            confirm: 'Stop and switch',
        },
        locationServicesRequiredModal: {
            title: 'Location access required',
            confirm: 'Open settings',
            prompt: 'Please allow location access in your device settings to start GPS distance tracking.',
        },
        gpsFloatingPillText: 'GPS tracking in progress...',
        liveActivity: {
            subtitle: 'Tracking distance',
            lockScreenBadgeText: 'Distance',
            lockScreenTrackingText: 'Tracking...',
            button: 'View progress',
        },
    },
    reportCardLostOrDamaged: {
        screenTitle: 'Report card lost or damaged',
        nextButtonLabel: 'Next',
        reasonTitle: 'Why do you need a new card?',
        cardDamaged: 'My card was damaged',
        cardLostOrStolen: 'My card was lost or stolen',
        confirmAddressTitle: 'Please confirm the mailing address for your new card.',
        cardDamagedInfo: 'Your new card will arrive in 2-3 business days. Your current card will continue to work until you activate your new one.',
        cardLostOrStolenInfo: 'Your current card will be permanently deactivated as soon as your order is placed. Most cards arrive in a few business days.',
        address: 'Address',
        deactivateCardButton: 'Deactivate card',
        shipNewCardButton: 'Ship new card',
        addressError: 'Address is required',
        reasonError: 'Reason is required',
        successTitle: 'Your new card is on the way!',
        successDescription: "You'll need to activate it once it arrives in a few business days. In the meantime, you can use a virtual card.",
    },
    eReceipt: {
        guaranteed: 'Guaranteed eReceipt',
        transactionDate: 'Transaction date',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: 'Start a chat, <success><strong>refer a friend</strong></success>.',
            header: 'Start a chat, refer a friend',
            closeAccessibilityLabel: 'Close, start a chat, refer a friend, banner',
            body: "Want your friends to use Expensify, too? Just start a chat with them and we'll take care of the rest.",
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: 'Submit an expense, <success><strong>refer your team</strong></success>.',
            header: 'Submit an expense, refer your team',
            closeAccessibilityLabel: 'Close, submit an expense, refer your team, banner',
            body: "Want your team to use Expensify, too? Just submit an expense to them and we'll take care of the rest.",
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: 'Refer a friend',
            body: "Want your friends to use Expensify, too? Just chat, pay, or split an expense with them and we'll take care of the rest. Or just share your invite link!",
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: 'Refer a friend',
            header: 'Refer a friend',
            body: "Want your friends to use Expensify, too? Just chat, pay, or split an expense with them and we'll take care of the rest. Or just share your invite link!",
        },
        copyReferralLink: 'Copy invite link',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `Chat with your account executive in <a href="${href}">${adminReportName}</a> for help`,
        default: `Message <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link> for help with setup`,
    },
    violations: {
        allTagLevelsRequired: 'All tags required',
        autoReportedRejectedExpense: 'This expense was rejected.',
        billableExpense: 'Billable no longer valid',
        cashExpenseWithNoReceipt: (formattedLimit?: string) => `Receipt required${formattedLimit ? ` over ${formattedLimit}` : ''}`,
        categoryNotAllowed: 'Category not allowed',
        categoryOutOfPolicy: 'Category no longer valid',
        conversionSurcharge: (surcharge: number) => `Applied ${surcharge}% conversion surcharge`,
        customUnitOutOfPolicy: 'Rate not valid for this workspace',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `Rate is only valid from ${startDate} to ${endDate}`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `Rate is only valid from ${startDate}`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `Rate is only valid until ${endDate}`,
        duplicatedTransaction: 'Potential duplicate',
        fieldRequired: 'Report fields are required',
        futureDate: 'Future date not allowed',
        inactiveVendor: 'Vendor no longer valid',
        invoiceMarkup: (invoiceMarkup: number) => `Marked up by ${invoiceMarkup}%`,
        maxAge: (maxAge: number) => `Date older than ${maxAge} days`,
        missingCategory: 'Missing category',
        missingComment: 'Description required for selected category',
        missingAttendees: 'Multiple attendees required for this category',
        missingTag: (tagName?: string) => `Missing ${tagName ?? 'tag'}`,
        nonDefaultAmount: 'Amount differs from workspace default',
        nonDefaultBillable: 'Billable differs from workspace default',
        nonDefaultCategory: 'Category differs from workspace default',
        nonDefaultComment: 'Description differs from workspace default',
        nonDefaultMerchant: 'Merchant differs from workspace default',
        nonDefaultReimbursable: 'Reimbursable differs from workspace default',
        nonDefaultTag: 'Tag differs from workspace default',
        nonDefaultTax: 'Tax differs from workspace default',
        nonDefaultVendor: 'Vendor differs from workspace default',
        modifiedAmount: (type?: ViolationDataType, displayPercentVariance?: number) => {
            switch (type) {
                case 'distance':
                    return 'Amount differs from calculated distance';
                case 'card':
                    return 'Amount greater than card transaction';
                default:
                    if (displayPercentVariance) {
                        return `Amount ${displayPercentVariance}% greater than scanned receipt`;
                    }
                    return 'Amount greater than scanned receipt';
            }
        },
        modifiedDate: 'Date differs from scanned receipt',
        increasedDistance: (formattedRouteDistance?: string) =>
            formattedRouteDistance ? `Distance exceeds the calculated route of ${formattedRouteDistance}` : 'Distance exceeds the calculated route',
        nonExpensiworksExpense: 'Non-Expensiworks expense',
        overAutoApprovalLimit: (formattedLimit: string) => `Expense exceeds auto-approval limit of ${formattedLimit}`,
        overCategoryLimit: (formattedLimit: string) => `Amount over ${formattedLimit}/person category limit`,
        overLimit: (formattedLimit: string) => `Amount over ${formattedLimit}/person limit`,
        overCategoryLimitPerNight: (formattedLimit: string) => `Nightly rate over ${formattedLimit}/person category limit`,
        overTripLimit: (formattedLimit: string) => `Amount over ${formattedLimit}/trip limit`,
        overLimitAttendee: (formattedLimit: string) => `Amount over ${formattedLimit}/person limit`,
        perDayLimit: (formattedLimit: string) => `Amount over daily ${formattedLimit}/person category limit`,
        receiptNotSmartScanned: 'Receipt and expense details added manually.',
        receiptRequired: (formattedLimit?: string, category?: string) => {
            if (formattedLimit && category) {
                return `Receipt required over ${formattedLimit} category limit`;
            }

            if (formattedLimit) {
                return `Receipt required over ${formattedLimit}`;
            }

            if (category) {
                return `Receipt required over category limit`;
            }

            return 'Receipt required';
        },
        itemizedReceiptRequired: (formattedLimit?: string) => `Itemized receipt required${formattedLimit ? ` over ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes: string | string[]) => {
            const preMessage = 'Prohibited expense:';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `alcohol`;
                    case 'gambling':
                        return `gambling`;
                    case 'tobacco':
                        return `tobacco`;
                    case 'adultEntertainment':
                        return `adult entertainment`;
                    case 'hotelIncidentals':
                        return `hotel incidentals`;
                    case 'giftCard':
                        return `gift card purchases`;
                    case 'handwrittenReceipt':
                        return `handwritten receipts`;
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
        ruleViolation: {
            fallback: 'Violates expense policy',
            anyExpense: 'Any expense',
            expense: (adjectives: string) => (adjectives ? `${adjectives} expense` : 'Expense'),
            perDiem: 'per diem',
            notExpenseType: (expenseType: string) => `not a ${expenseType}`,
            billable: {
                enabled: 'Billable',
                disabled: 'Non-billable',
            },
            reimbursable: {
                enabled: 'Reimbursable',
                disabled: 'Non-reimbursable',
            },
            withoutCategory: 'without a category',
            fromMerchant: (merchant: string) => `from ${merchant}`,
            notFromMerchant: (merchant: string) => `not from ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `from merchants containing ${merchant}`,
            notFromMerchantsContaining: (merchant: string) => `not from merchants containing ${merchant}`,
            withVendor: (vendor: string) => `with vendor ${vendor}`,
            withoutVendor: (vendor: string) => `without vendor ${vendor}`,
            fromVendor: (vendor: string) => `from ${vendor}`,
            notFromVendor: (vendor: string) => `not from ${vendor}`,
            overAmount: (amount: string) => `over ${amount}`,
            amountOrMore: (amount: string) => `${amount} or more`,
            underAmount: (amount: string) => `under ${amount}`,
            amountOrLess: (amount: string) => `${amount} or less`,
            withoutTag: 'without a tag',
            tagged: (tag: string) => `tagged ${tag}`,
            inCurrency: (currency: string) => `in ${currency}`,
            notInCurrency: (currency: string) => `not in ${currency}`,
            paidInCurrency: (currency: string) => `paid in ${currency}`,
            notPaidInCurrency: (currency: string) => `not paid in ${currency}`,
            attachment: 'an attachment',
            attribute: (attribute: string) => `a ${attribute}`,
            withAttributes: (attributes: string) => `with ${attributes}`,
            withoutAttributes: (attributes: string) => `without ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `at ${merchantCode}`,
        },
        reviewRequired: 'Review required',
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
                return "Can't auto-match receipt due to broken bank connection.";
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return "Can't auto-match receipt due to a temporary bank issue. Please try again later.";
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return "Can't auto-match receipt because your bank connection needs re-authentication.";
                    }
                    return isMarkAsCash
                        ? `Can't auto-match receipt because your bank connection needs re-authentication. Mark as cash to ignore, or <a href="${connectionLink}">reconnect</a> to match the receipt.`
                        : `Can't auto-match receipt because your bank connection needs re-authentication. <a href="${connectionLink}">Reconnect</a> to match the receipt.`;
                }
                return isAdmin
                    ? `Bank connection needs re-authentication. <a href="${companyCardPageURL}">Reconnect to match receipt</a>`
                    : 'Bank connection needs re-authentication. Ask an admin to reconnect to match receipt.';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return "Can't auto-match receipt due to broken bank connection.";
                }
                return isMarkAsCash
                    ? `Can't auto-match receipt due to broken card connection. Mark as cash to ignore, or <a href="${connectionLink}">fix the card</a> to match the receipt.`
                    : `Can't auto-match receipt due to broken card connection. <a href="${connectionLink}">Fix the card</a> to match the receipt.`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin
                    ? `Bank connection broken. <a href="${companyCardPageURL}">Reconnect to match receipt</a>`
                    : 'Bank connection broken. Ask an admin to reconnect to match receipt.';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin ? `Ask ${member} to mark as a cash or wait 7 days and try again` : 'Awaiting merge with card transaction.';
            }

            return '';
        },
        brokenConnection530Error: 'Receipt pending due to broken bank connection',
        brokenConnection531Error: "Can't auto-match receipt due to a temporary bank issue. Please try again later.",
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Receipt pending due to broken bank connection. Please resolve in <a href="${workspaceCompanyCardRoute}">Company cards</a>.</muted-text-label>`,
        memberBrokenConnectionError: 'Receipt pending due to broken bank connection. Please ask a workspace admin to resolve.',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Receipt pending because your bank connection needs re-authentication. Please resolve in <a href="${workspaceCompanyCardRoute}">Company cards</a>.</muted-text-label>`,
        memberReauthConnectionError: 'Receipt pending because your bank connection needs re-authentication. Please ask a workspace admin to resolve.',
        markAsCashToIgnore: 'Mark as cash to ignore and request payment.',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: 'merchant', date: 'date', amount: 'amount'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                let fieldList = '';
                if (translated.length === 1) {
                    fieldList = translated.at(0) ?? '';
                } else if (translated.length === 2) {
                    fieldList = translated.join(' and ');
                } else {
                    fieldList = `${translated.slice(0, translated.length - 1).join(', ')}, and ${translated.at(-1)}`;
                }
                return `Receipt scanning failed — missing ${fieldList}.${canEdit ? ' Enter details manually.' : ''}`;
            }
            return `Receipt scanning failed.${canEdit ? ' Enter details manually.' : ''}`;
        },
        receiptGeneratedWithAI: 'Potential AI-generated receipt',
        someTagLevelsRequired: (tagName?: string) => `Missing ${tagName ?? 'Tag'}`,
        tagOutOfPolicy: (tagName?: string) => `${tagName ?? 'Tag'} no longer valid`,
        taxAmountChanged: 'Tax amount was modified',
        taxOutOfPolicy: (taxName?: string) => `${taxName ?? 'Tax'} no longer valid`,
        taxRateChanged: 'Tax rate was modified',
        taxRequired: 'Missing tax rate',
        none: 'None',
        taxCodeToKeep: 'Choose which tax code to keep',
        tagToKeep: 'Choose which tag to keep',
        isTransactionReimbursable: 'Choose if transaction is reimbursable',
        merchantToKeep: 'Choose which merchant to keep',
        descriptionToKeep: 'Choose which description to keep',
        categoryToKeep: 'Choose which category to keep',
        isTransactionBillable: 'Choose if transaction is billable',
        keepThisOne: 'Keep this one',
        confirmDetails: `Confirm the details you're keeping`,
        confirmDuplicatesInfo: `The duplicates you don't keep will be held for the submitter to delete.`,
        confirmDuplicatesRemovedInfo: `The duplicates you don't keep will be removed.`,
        cannotMergeDuplicates: 'You can only merge expenses on draft or outstanding reports. Retract it and try again.',
        cannotMergeCardDuplicates: "Card expenses can't be merged with each other. Go back and choose Keep all.",
        cannotRemoveCardDuplicate: "Card expenses can't be removed. Go back and keep the card expense.",
        hold: 'This expense was put on hold',
        resolvedDuplicates: 'resolved the duplicate',
        companyCardRequired: 'Company card purchases required',
        noRoute: 'Please select a valid address',
        /**
         * Parameter-free labels for submitted violations shown in Search table columns.
         * Prefer these over sibling `violations.*` keys when violation data/context is unavailable.
         */
        shortName: {
            allTagLevelsRequired: 'All tags required',
            autoReportedRejectedExpense: 'Expense rejected',
            billableExpense: 'Billable no longer valid',
            cashExpenseWithNoReceipt: 'Receipt required',
            categoryNotAllowed: 'Category not allowed',
            categoryOutOfPolicy: 'Category no longer valid',
            companyCardRequired: 'Company card required',
            conversionSurcharge: 'Conversion surcharge applied',
            customUnitOutOfPolicy: 'Rate not valid for workspace',
            customUnitRateOutOfDateRange: 'Rate outside valid dates',
            duplicatedTransaction: 'Potential duplicate',
            fieldRequired: 'Report field required',
            futureDate: 'Future date not allowed',
            hold: 'Expense on hold',
            inactiveVendor: 'Vendor no longer valid',
            increasedDistance: 'Distance exceeds route',
            invoiceMarkup: 'Invoice marked up',
            itemizedReceiptRequired: 'Itemized receipt required',
            maxAge: 'Date older than max expense age',
            missingAttendees: 'Attendees required',
            missingCategory: 'Missing category',
            missingComment: 'Description required',
            missingTag: 'Missing tag',
            modifiedAmount: 'Amount modified',
            modifiedDate: 'Date modified',
            noRoute: 'No valid route',
            nonDefaultAmount: 'Non-default amount',
            nonDefaultBillable: 'Non-default billable setting',
            nonDefaultCategory: 'Non-default category',
            nonDefaultComment: 'Non-default description',
            nonDefaultMerchant: 'Non-default merchant',
            nonDefaultReimbursable: 'Non-default reimbursable setting',
            nonDefaultTag: 'Non-default tag',
            nonDefaultTax: 'Non-default tax',
            nonDefaultVendor: 'Non-default vendor',
            nonExpensiworksExpense: 'Non-Expensiworks expense',
            overAutoApprovalLimit: 'Over auto-approval limit',
            overCategoryLimit: 'Over category limit',
            overLimit: 'Over limit',
            overTripLimit: 'Over trip limit',
            perDayLimit: 'Over daily limit',
            prohibitedExpense: 'Prohibited expense',
            receiptGeneratedWithAI: 'Possible AI-generated receipt',
            receiptNotSmartScanned: 'Receipt added manually',
            receiptRequired: 'Receipt required',
            rter: 'Awaiting card match',
            smartscanFailed: 'Receipt scanning failed',
            someTagLevelsRequired: 'Tag required',
            tagOutOfPolicy: 'Tag no longer valid',
            overLimitAttendee: 'Over person limit',
            customRules: 'Custom rule violation',
            ruleViolation: 'Rule violation',
            taxAmountChanged: 'Tax amount modified',
            taxOutOfPolicy: 'Tax rate no longer valid',
            taxRateChanged: 'Tax rate modified',
            taxRequired: 'Missing tax rate',
        },
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName: string) => `${fieldName} is required`,
        reportContainsExpensesWithViolations: 'Report contains expenses with violations.',
        reportHasErrors: 'Report has errors.',
    },
    violationDismissal: {
        rter: {
            manual: 'marked this receipt as cash',
        },
        duplicatedTransaction: {
            manual: 'resolved the duplicate',
        },
    },
    videoPlayer: {
        play: 'Play',
        pause: 'Pause',
        fullscreen: 'Fullscreen',
        playbackSpeed: 'Playback speed',
        expand: 'Expand',
        mute: 'Mute',
        unmute: 'Unmute',
        normal: 'Normal',
    },
    exitSurvey: {
        header: 'Before you go',
        reasonPage: {
            title: "Please tell us why you're leaving",
            subtitle: 'Before you go, please tell us why you’d like to switch to Expensify Classic.',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: "I need a feature that's only available in Expensify Classic.",
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: "I don't understand how to use New Expensify.",
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'I understand how to use New Expensify, but I prefer Expensify Classic.',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: "What feature do you need that isn't available in New Expensify?",
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'What are you trying to do?',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Why do you prefer Expensify Classic?',
        },
        responsePlaceholder: 'Your response',
        thankYou: 'Thanks for the feedback!',
        thankYouSubtitle: 'Your responses will help us build a better product to get stuff done. Thank you so much!',
        goToExpensifyClassic: 'Switch to Expensify Classic',
        offlineTitle: "Looks like you're stuck here...",
        offline:
            "You appear to be offline. Unfortunately, Expensify Classic doesn't work offline, but New Expensify does. If you prefer to use Expensify Classic, try again when you have an internet connection.",
        quickTip: 'Quick tip...',
        quickTipSubTitle: 'You can go straight to Expensify Classic by visiting expensify.com. Bookmark it for an easy shortcut!',
        bookACall: 'Book a call',
        bookACallTitle: 'Would you like to speak to a product manager?',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: 'Chatting directly on expenses and reports',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: 'Ability to do everything on mobile',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: 'Travel and expense at the speed of chat',
        },
        bookACallTextTop: 'By switching to Expensify Classic, you will miss out on:',
        bookACallTextBottom: 'We’d be excited to get on a call with you to understand why. You can book a call with one of our senior product managers to discuss your needs.',
        takeMeToExpensifyClassic: 'Take me to Expensify Classic',
        goBackJustOnce: 'Go back just once',
    },
    systemMessage: {
        mergedWithCashTransaction: 'matched a receipt to this transaction',
        mergedExpenseDeleted: 'merged expenses and moved one to Deleted',
    },
    subscription: {
        authenticatePaymentCard: 'Authenticate payment card',
        mobileReducedFunctionalityMessage: 'You can’t make changes to your subscription in the mobile app.',
        badge: {
            freeTrial: ({count}: {count: number}) => ({
                one: 'Free trial: 1 day left',
                other: `Free trial: ${count} days left`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: 'Your payment info is outdated',
                subtitle: (date: string) => `Update your payment card by ${date} to continue using all of your favorite features.`,
            },
            policyOwnerAmountOwedOverdue: {
                title: 'Your payment could not be processed',
                subtitle: (date?: string, purchaseAmountOwed?: string) =>
                    date && purchaseAmountOwed
                        ? `Your ${date} charge of ${purchaseAmountOwed} could not be processed. Please add a payment card to clear the amount owed.`
                        : 'Please add a payment card to clear the amount owed.',
            },
            policyOwnerUnderInvoicing: {
                title: 'Your payment info is outdated',
                subtitle: (date: string) => `Your payment is past due. Please pay your invoice by ${date} to avoid service interruption.`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: 'Your payment info is outdated',
                subtitle: 'Your payment is past due. Please pay your invoice.',
            },
            travelInvoiceOverdue: {
                title: 'Your travel invoice is past due',
                subtitle: (date: string) => `Pay your travel invoice by ${date} to keep booking travel.`,
            },
            travelInvoiceOverdueLocked: {
                title: 'Travel booking is paused',
                subtitle: 'Your travel invoice is past due. Pay it to start booking travel again.',
            },
            billingDisputePending: {
                title: 'Your card couldn’t be charged',
                subtitle: (amountOwed: number, cardEnding: string) =>
                    `You disputed the ${amountOwed} charge on the card ending in ${cardEnding}. Your account will be locked until the dispute is resolved with your bank.`,
            },
            cardAuthenticationRequired: {
                title: 'Your payment card hasn’t been fully authenticated.',
                subtitle: (cardEnding: string) => `Please complete the authentication process to activate your payment card ending in ${cardEnding}.`,
            },
            insufficientFunds: {
                title: 'Your card couldn’t be charged',
                subtitle: (amountOwed: number) =>
                    `Your payment card was declined due to insufficient funds. Please retry or add a new payment card to clear your ${amountOwed} outstanding balance.`,
            },
            cardExpired: {
                title: 'Your card couldn’t be charged',
                subtitle: (amountOwed: number) => `Your payment card expired. Please add a new payment card to clear your ${amountOwed} outstanding balance.`,
            },
            cardExpireSoon: {
                title: 'Your card is expiring soon',
                subtitle: 'Your payment card will expire at the end of this month. Click the three-dot menu below to update it and continue using all your favorite features.',
            },
            retryBillingSuccess: {
                title: 'Success!',
                subtitle: 'Your card has been billed successfully.',
            },
            retryBillingError: {
                title: 'Your card couldn’t be charged',
                subtitle: 'Before retrying, please call your bank directly to authorize Expensify charges and remove any holds. Otherwise, try adding a different payment card.',
            },
            cardOnDispute: (amountOwed: string, cardEnding: string) =>
                `You disputed the ${amountOwed} charge on the card ending in ${cardEnding}. Your account will be locked until the dispute is resolved with your bank.`,
            preTrial: {
                title: 'Start a free trial',
                subtitle: 'As a next step, <a href="#">complete your setup checklist</a> so your team can start expensing.',
            },
            trialStarted: {
                title: ({count}: {count: number}) => ({
                    one: 'Trial: 1 day left!',
                    other: `Trial: ${count} days left!`,
                }),
                badgeTitle: ({count}: {count: number}) => ({
                    one: '1 day left!',
                    other: `${count} days left!`,
                }),
                subtitle: 'Add a payment card to continue using all of your favorite features.',
            },
            trialEnded: {
                title: 'Your free trial has ended',
                subtitle: 'Add a payment card to continue using all of your favorite features.',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `Your subscription ends ${date}`,
                subtitle: 'Turn on auto-renew to keep your current pricing.',
                manage: 'Manage',
            },
            earlyDiscount: {
                claimOffer: 'Claim offer',
                subscriptionPageTitle: (discountType: number) => `<strong>${discountType}% off your first year!</strong> Just add a payment card and start an annual subscription.`,
                onboardingChatTitle: (discountType: number) => `Limited-time offer: ${discountType}% off your first year!`,
                subtitle: (days: number, hours: number, minutes: number, seconds: number) => `Claim within ${days > 0 ? `${days}d : ` : ''}${hours}h : ${minutes}m : ${seconds}s`,
            },
        },
        cardSection: {
            title: 'Payment',
            subtitle: 'Add a card to pay for your Expensify subscription.',
            addCardButton: 'Add payment card',
            addPaymentCardTitle: 'Add a payment card',
            addCard: 'Add card',
            cardInfo: (name: string, expiration: string, currency: string) => `Name: ${name}, Expiration: ${expiration}, Currency: ${currency}`,
            cardNextPayment: (nextPaymentDate: string) => `Your next payment date is ${nextPaymentDate}.`,
            cardEnding: (cardNumber: string) => `Card ending in ${cardNumber}`,
            changeCard: 'Change payment card',
            changeCurrency: 'Change payment currency',
            cardNotFound: 'No payment card added',
            retryPaymentButton: 'Retry payment',
            authenticatePayment: 'Authenticate payment',
            requestRefund: 'Request refund',
            requestRefundModal: {
                full: 'Getting a refund is easy, just downgrade your account before your next billing date and you’ll receive a refund. <br /> <br /> Heads up: Downgrading your account means your workspace(s) will be deleted. This action can’t be undone, but you can always create a new workspace if you change your mind.',
                confirm: 'Delete workspace(s) and downgrade',
            },
            viewPaymentHistory: 'View payment history',
        },
        yourPlan: {
            title: 'Your plan',
            plan: 'Plan',
            exploreAllPlans: 'Explore all plans',
            customPricing: 'Custom pricing',
            asLowAs: (price: string) => `as low as ${price} per active member/month`,
            pricePerMemberMonth: (price: string) => `${price} per member/month`,
            pricePerMemberPerMonth: (price: string) => `${price} per member per month`,
            perMemberMonth: 'per member/month',
            collect: {
                title: 'Collect',
                description: 'The small business plan that gives you expense, travel, and chat.',
                priceAnnual: (lower: string, upper: string) => `From ${lower}/active member with the Expensify Card, ${upper}/active member without the Expensify Card.`,
                pricePayPerUse: (lower: string, upper: string) => `From ${lower}/active member with the Expensify Card, ${upper}/active member without the Expensify Card.`,
                benefit1: 'Receipt scanning',
                benefit2: 'Reimbursements',
                benefit3: 'Corporate card management',
                benefit4: 'Expense and travel approvals',
                benefit5: 'Travel booking and rules',
                benefit6: 'QuickBooks/Xero integrations',
                benefit7: 'Chat on expenses, reports, and rooms',
                benefit8: 'AI and human support',
            },
            control: {
                title: 'Control',
                description: 'Expense, travel, and chat for larger businesses.',
                priceAnnual: (lower: string, upper: string) => `From ${lower}/active member with the Expensify Card, ${upper}/active member without the Expensify Card.`,
                pricePayPerUse: (lower: string, upper: string) => `From ${lower}/active member with the Expensify Card, ${upper}/active member without the Expensify Card.`,
                benefit1: 'Everything in the Collect plan',
                benefit2: 'Multi-level approval workflows',
                benefit3: 'Custom expense rules',
                benefit4: 'ERP integrations (NetSuite, Sage Intacct, Oracle, Certinia)',
                benefit5: 'HR integrations (Gusto, TriNet, Workday)',
                benefit6: 'SAML/SSO',
                benefit7: 'Custom insights and reporting',
                benefit8: 'Budgeting',
            },
            thisIsYourCurrentPlan: 'This is your current plan',
            downgrade: 'Downgrade to Collect',
            upgrade: 'Upgrade to Control',
            addMembers: 'Add members',
            saveWithExpensifyTitle: 'Save with the Expensify Card',
            saveWithExpensifyDescription: 'Use our savings calculator to see how cash back from the Expensify Card can reduce your Expensify bill.',
            saveWithExpensifyButton: 'Learn more',
        },
        compareModal: {
            comparePlans: 'Compare Plans',
            subtitle: `<muted-text>Unlock the features you need with the plan that’s right for you. <a href="${CONST.PRICING}">View our pricing page</a> or a complete feature breakdown of each of our plans.</muted-text>`,
        },
        details: {
            title: 'Subscription details',
            annual: 'Annual subscription',
            creditBalance: 'Credit balance',
            taxExempt: 'Request tax exempt status',
            taxExemptEnabled: 'Tax exempt',
            payPerUse: 'Pay-per-use',
            subscriptionSize: 'Subscription size',
            zeroCommitment: 'Zero commitment at the discounted annual subscription rate',
        },
        subscriptionSize: {
            title: 'Subscription size',
            yourSize: 'Your subscription size is the number of open seats that can be filled by any active member in a given month.',
            eachMonth:
                'Each month, your subscription covers up to the number of active members set above. Any time you increase your subscription size, you’ll start a new 12-month subscription at that new size.',
            note: 'Note: An active member is anyone who has created, edited, submitted, approved, reimbursed, or exported expense data tied to your company workspace.',
            confirmDetails: 'Confirm your new annual subscription details:',
            subscriptionSize: 'Subscription size',
            activeMembers: (size: number) => `${size} active members/month`,
            subscriptionRenews: 'Subscription renews',
            youCantDowngrade: 'You can’t downgrade during your annual subscription.',
            youAlreadyCommitted: (size: number, date: string) =>
                `You already committed to an annual subscription size of ${size} active members per month until ${date}. You can switch to a pay-per-use subscription on ${date} by disabling auto-renew.`,
            error: {
                size: 'Please enter a valid subscription size',
                sameSize: 'Please enter a number different than your current subscription size',
            },
        },
        paymentCard: {
            addPaymentCard: 'Add payment card',
            enterPaymentCardDetails: 'Enter your payment card details',
            security: 'Expensify is PCI-DSS compliant, uses bank-level encryption, and utilizes redundant infrastructure to protect your data.',
            learnMoreAboutSecurity: 'Learn more about our security.',
        },
        expensifyCode: {
            title: 'Expensify code',
            discountCode: 'Discount code',
            enterCode: 'Enter an Expensify code to apply to your subscription.',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `You will get a ${promoDiscount}% discount on your next ${validBillingCycles ? `${validBillingCycles} ` : ''}billing charges.`,
            apply: 'Apply',
            error: {
                invalid: 'This code is invalid',
            },
        },
        paymentHistory: {
            title: 'View payment history',
            subtitle: 'Your complete monthly payment history charged to this account.',
            payments: 'Payments',
            inclTax: 'incl. tax',
            empty: 'No payments yet.',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 active user',
                other: `${count} active users`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 member',
                other: `${count} members`,
            }),
            state: {
                paid: 'Paid',
                cleared: 'Cleared',
                failed: 'Failed',
                refunded: 'Refunded',
                disputed: 'Disputed',
                balanceTransfer: 'Balance transfer',
            },
            details: 'Payment details',
            badge: {
                balanceTransferTo: ({email}: PaymentDetailsBadgeEmailParams) => `Balance transfer to ${email}`,
                balanceTransferFrom: ({email}: PaymentDetailsBadgeEmailParams) => `Balance transfer from ${email}`,
                disputedPending: ({date}: PaymentDetailsBadgeDateParams) => `Disputed on ${date} (Pending)`,
                disputedRefunded: ({date}: PaymentDetailsBadgeDateParams) => `Disputed on ${date} (Refunded)`,
                disputedClosed: ({date}: PaymentDetailsBadgeDateParams) => `Disputed on ${date} (Closed)`,
                refundedOn: ({date}: PaymentDetailsBadgeDateParams) => `Refunded on ${date}`,
                refundedAmountOn: ({amount, date}: PaymentDetailsPartialRefundParams) => `Refunded ${amount} on ${date}`,
            },
            billedTo: 'Billed to',
            activity: 'Activity',
            findActiveUser: 'Find an active user',
            findMember: 'Find a member',
            viewReceipt: 'View receipt',
            viewInvoice: 'View invoice',
        },
        subscriptionSettings: {
            title: 'Subscription settings',
            subscriptionType: 'Subscription type',
            memberCount: ({count}: {count: number}) => ({
                one: '1 member',
                other: `${count} members`,
            }),
            sizeNotSet: `<muted-text-label>If you don't set your subscription size now, we'll set it automatically based on your first month's active member count. <a href="${CONST.PRICING}">Learn more</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `${code} applied`,
            secretExpensifyCodeApplied: 'Expensify code applied',
            addExpensifyCode: 'Add Expensify code',
            saveWithAnnualSubscription: 'Save with an annual subscription',
            annual: 'Annual',
            autoRenew: 'Auto-renew',
            autoIncrease: 'Auto-increase annual seats',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `Save up to ${amountWithCurrency}/month per active member. Extra seats are added automatically when active users exceed your subscription, extending your annual end date.`,
            disableAutoRenew: 'Disable auto-renew',
            helpUsImprove: 'Help us improve Expensify',
            whatsMainReason: "What's the main reason you're disabling auto-renew?",
            renewsOn: (date: string) => `Renews on ${date}.`,
            pricingConfiguration: 'Pricing depends on configuration. For the lowest price, choose an annual subscription and get the Expensify Card.',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>Learn more on our <a href="${CONST.PRICING}">pricing page</a> or chat with our team in your ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">#admins room.</a>` : '#admins room.'}</muted-text>`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>For the lowest price, choose an annual subscription and get the Expensify Card. Learn more on our <a href="${CONST.PRICING}">pricing page</a> or chat with our team in your ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">#admins room.</a>` : '#admins room.'}</muted-text>`,
            estimatedPrice: 'Estimated price',
            changesBasedOn: 'This changes based on your Expensify Card usage and the subscription options below.',
            collectBillingDescription: 'Collect workspaces are billed monthly per member, with no annual commitment.',
            pricing: 'Pricing',
        },
        cancelSubscription: {
            title: 'Cancel subscription',
            subtitle: 'What’s the main reason you’re canceling your subscription?',
            subscriptionCanceled: {
                title: 'Subscription canceled',
                subtitle: 'Your annual subscription has been canceled.',
                info: 'If you want to keep using your workspace(s) on a pay-per-use basis, you’re all set.',
                preventFutureActivity: (workspacesListRoute: string) =>
                    `If you'd like to prevent future activity and charges, you must <a href="${workspacesListRoute}">delete your workspace(s)</a>. Note that when you delete your workspace(s), you'll be charged for any outstanding activity that was incurred during the current calendar month.`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `To prevent future activity and charges, <a href="${workspacesListRoute}">archive all your paid workspaces</a>. Archived workspaces with billable activity during the current month will still be included in your bill.`,
            },
            requestSubmitted: {
                title: 'Request submitted',
                subtitle:
                    'Thanks for letting us know you’re interested in canceling your subscription. We’re reviewing your request and will be in touch soon via your chat with <concierge-link>Concierge</concierge-link>.',
            },
            acknowledgement: `By requesting cancellation, I acknowledge and agree that Expensify has no obligation to grant such request under the Expensify <a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>Terms of Service</a>  or other applicable services agreement between me and Expensify and that Expensify retains sole discretion with regard to granting any such request.`,
        },
    },
    feedbackSurvey: {
        tooLimited: 'Functionality needs improvement',
        tooExpensive: 'Too expensive',
        inadequateSupport: 'Inadequate customer support',
        businessClosing: 'Company closing, downsizing, or acquired',
        additionalInfoTitle: 'What software are you moving to and why?',
        additionalInfoInputLabel: 'Your response',
    },
    roomChangeLog: {
        updateRoomDescription: 'set the room description to:',
        clearRoomDescription: 'cleared the room description',
        changedRoomAvatar: 'changed the room avatar',
        removedRoomAvatar: 'removed the room avatar',
    },
    delegate: {
        leaveAccount: 'Leave account',
        leaveAccountConfirmationText: "You'll return to your own account. You won't be fully signed out.",
        switchAccount: 'Switch accounts:',
        switch: 'Switch',
        copilot: 'Copilot',
        copilotDelegatedAccess: 'Copilot: Delegated access',
        copilotDelegatedAccessDescription: 'Allow other members and agents to access your account.',
        learnMoreAboutDelegatedAccess: 'Learn more about delegated access',
        addCopilot: 'Add a copilot',
        membersCanAccessYourAccount: 'These members can access your account:',
        youCanAccessTheseAccounts: 'You can access these accounts:',
        role: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Full';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Limited';
                default:
                    return '';
            }
        },
        genericError: 'Oops, something went wrong. Please try again.',
        onBehalfOfMessage: (delegator: string) => `on behalf of ${delegator}`,
        accessLevel: 'Access level',
        confirmCopilot: 'Confirm your copilot below.',
        accessLevelDescription: 'Choose an access level below. Both Full and Limited access allow copilots to view all conversations and expenses.',
        roleDescription: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Allow another member to take all actions in your account, on your behalf. Includes chat, submissions, approvals, payments, settings updates, and more.';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Allow another member to take most actions in your account, on your behalf. Excludes approvals, payments, rejections, and holds.';
                default:
                    return '';
            }
        },
        removeCopilot: 'Remove copilot',
        removeCopilotConfirmation: 'Are you sure you want to remove this copilot?',
        removeCopilotAccess: 'Remove my copilot access',
        removeCopilotAccessTitle: 'Remove copilot access?',
        removeCopilotAccessConfirmation: (delegatorName: string) =>
            `Are you sure you want to remove your copilot access to ${delegatorName}'s Expensify account? This action cannot be undone.`,
        removeCopilotAccessConfirm: 'Remove access',
        changeAccessLevel: 'Change access level',
        makeSureItIsYou: "Let's make sure it's you",
        enterSecurityCode: (contactMethod: string) => `Please enter the security code sent to ${contactMethod} to add a copilot. It should arrive within a minute or two.`,
        enterSecurityCodeUpdate: (contactMethod: string) => `Please enter the security code sent to ${contactMethod} to update your copilot.`,
        notAllowed: 'Not so fast...',
        noAccessMessage: Str.dedent(`
            As a copilot, you don't have access to
            this page. Sorry!
        `),
        notAllowedMessage: (accountOwnerEmail: string) =>
            `As a <a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">copilot</a> for ${accountOwnerEmail}, you don't have permission to take this action. Sorry!`,
        copilotAccess: 'Copilot access',
    },
    debug: {
        debug: 'Debug',
        details: 'Details',
        JSON: 'JSON',
        reportActions: 'Actions',
        reportActionPreview: 'Preview',
        nothingToPreview: 'Nothing to preview',
        editJson: 'Edit JSON:',
        preview: 'Preview:',
        missingProperty: ({propertyName}: {propertyName: string}) => `Missing ${propertyName}`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `Invalid property: ${propertyName} - Expected: ${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `Invalid value - Expected: ${expectedValues}`,
        missingValue: 'Missing value',
        createReportAction: 'Create Report Action',
        reportAction: 'Report Action',
        report: 'Report',
        transaction: 'Transaction',
        violations: 'Violations',
        transactionViolation: 'Transaction Violation',
        hint: "Data changes won't be sent to the backend",
        textFields: 'Text fields',
        numberFields: 'Number fields',
        booleanFields: 'Boolean fields',
        constantFields: 'Constant fields',
        dateTimeFields: 'DateTime fields',
        date: 'Date',
        time: 'Time',
        none: 'None',
        visibleInLHN: 'Visible in LHN',
        GBR: 'GBR',
        RBR: 'RBR',
        true: 'true',
        false: 'false',
        viewReport: 'View Report',
        viewTransaction: 'View transaction',
        createTransactionViolation: 'Create transaction violation',
        reasonVisibleInLHN: {
            hasDraftComment: 'Has draft comment',
            hasGBR: 'Has GBR',
            hasRBR: 'Has RBR',
            pinnedByUser: 'Pinned by member',
            hasIOUViolations: 'Has IOU violations',
            hasAddWorkspaceRoomErrors: 'Has add workspace room errors',
            isUnread: 'Is unread (focus mode)',
            isArchived: 'Is archived (most recent mode)',
            isSelfDM: 'Is self DM',
            isFocused: 'Is temporarily focused',
        },
        reasonGBR: {
            hasJoinRequest: 'Has join request (admin room)',
            isUnreadWithMention: 'Is unread with mention',
            isWaitingForAssigneeToCompleteAction: 'Is waiting for assignee to complete action',
            hasChildReportAwaitingAction: 'Has child report awaiting action',
            hasUnresolvedCardFraudAlert: 'Has unresolved card fraud alert',
            hasDEWApproveFailed: 'Has DEW approve failed',
        },
        reasonRBR: {
            hasErrors: 'Has errors in report or report actions data',
            hasViolations: 'Has violations',
            hasTransactionThreadViolations: 'Has transaction thread violations',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: "There's a report awaiting action",
            theresAReportWithErrors: "There's a report with errors",
            theresAWorkspaceWithCustomUnitsErrors: "There's a workspace with custom units errors",
            theresAProblemWithAWorkspaceMember: "There's a problem with a workspace member",
            theresAProblemWithAWorkspaceReimbursementExport: 'There was a problem with a workspace connection export setting.',
            theresAProblemWithAContactMethod: "There's a problem with a contact method",
            aContactMethodRequiresVerification: 'A contact method requires verification',
            theresAProblemWithAPaymentMethod: "There's a problem with a payment method",
            theresAProblemWithAWorkspace: "There's a problem with a workspace",
            theresAProblemWithYourReimbursementAccount: "There's a problem with your reimbursement account",
            theresABillingProblemWithYourSubscription: "There's a billing problem with your subscription",
            yourSubscriptionHasBeenSuccessfullyRenewed: 'Your subscription has been successfully renewed',
            theresWasAProblemDuringAWorkspaceConnectionSync: 'There was a problem during a workspace connection sync',
            theresAProblemWithYourWallet: "There's a problem with your wallet",
            theresAProblemWithYourWalletTerms: "There's a problem with your wallet terms",
            aBankAccountIsLocked: 'A bank account is locked',
            completeHrSetup: 'Complete HR setup',
            theresAProblemWithAnHRConnection: "There's a problem with an HR connection",
            theresAProblemWithYourAgent: "There's a problem with your agent(s)",
            aBankAccountFailedValidation: 'A bank account has failed validation',
            theresAProblemWithAGmailConnection: "There's a problem with a Gmail connection",
        },
    },
    emptySearchView: {
        takeATestDrive: 'Take a test drive',
    },
    migratedUserWelcomeModal: {
        title: 'Welcome to New Expensify!',
        subtitle: "It's got everything you love from our classic experience with a whole bunch of upgrades to make your life even easier:",
        confirmText: "Let's go!",
        helpText: 'Try 2-min demo',
        features: {
            search: 'More powerful search on mobile, web, and desktop',
            concierge: 'Built-in Concierge AI to help automate your expenses',
            chat: 'Chat on any expense to resolve questions quickly',
        },
    },
    submitPlanWelcomeModal: {
        title: 'Want a FREE employee plan?',
        description: "Don't wait for your company to get Expensify. We built a free plan just for you:",
        confirmText: 'Get the free plan',
        dismissText: 'No thanks',
        features: {
            getReimbursed: 'Get reimbursed faster, right in Expensify',
            buildReports: 'Build expense reports in seconds',
            categorize: 'Categorize your expenses',
            inviteBoss: "Invite your boss when you're ready",
        },
    },
    productMarketingWindow: {
        insights: {
            heading: 'Insights: Your spend, explained.',
            body: 'See where your money goes, what’s slowing your close, and the numbers behind it all in one click.',
        },
        tryItOut: 'Try it out',
    },
    productTrainingTooltip: {
        // TODO: CONCIERGE_LHN_GBR tooltip will be replaced by a tooltip in the #admins room
        // https://github.com/Expensify/App/issues/57045#issuecomment-2701455668
        conciergeLHNGBR: '<tooltip>Get started <strong>here!</strong></tooltip>',
        accountSwitcher: '<tooltip>You can now copilot into another account!</tooltip>',
        outstandingFilter: '<tooltip>Filter for expenses\nthat <strong>need approval</strong></tooltip>',
        scanTestDriveTooltip: '<tooltip>Send this receipt to\n<strong>complete the test drive!</strong></tooltip>',
        gpsTooltip: "<tooltip>GPS tracking in progress! When you're done, stop tracking below.</tooltip>",
        hasFilterNegation: '<tooltip>Search for expenses without receipts using <strong>-has:receipt</strong>.</tooltip>',
        mileageRateAutoUpdated: '<tooltip>We updated the rate based on your travel date.</tooltip>',
        markAllAsRead: '<tooltip>Right-click to <strong>mark all as read</strong>.</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>Long-press to <strong>mark all as read</strong>.</tooltip>',
        connectionsMoved: 'All your connections in one place',
    },
    tableEditMode: {
        expensesUpdated: ({count}: {count: number}) => ({
            one: `1 expense updated`,
            other: `${count} expenses updated`,
        }),
    },
    discardChangesConfirmation: {
        title: 'Discard changes?',
        body: 'Are you sure you want to discard the changes you made?',
        confirmText: 'Discard changes',
    },
    scheduledCall: {
        book: {
            title: 'Schedule call',
            description: 'Find a time that works for you.',
            slots: ({date}: {date: string}) => `<muted-text>Available times for <strong>${date}</strong></muted-text>`,
        },
        confirmation: {
            title: 'Confirm call',
            description: "Make sure the details below look good to you. Once you confirm the call, we'll send an invite with more info.",
            setupSpecialist: 'Your account executive',
            meetingLength: 'Meeting length',
            dateTime: 'Date & time',
            minutes: '30 minutes',
        },
        callScheduled: 'Call scheduled',
    },
    autoSubmitModal: {
        title: 'All clear and submitted!',
        description: 'All warnings and violations has been cleared so:',
        submittedExpensesTitle: 'These expenses have been submitted',
        submittedExpensesDescription: 'These expenses have been sent to your approver but can still be edited until they are approved.',
        pendingExpensesTitle: 'Pending expenses have been moved',
        pendingExpensesDescription: 'Any pending card expenses have been moved to a separate report until they post.',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: 'Take a 2-minute test drive',
        },
        banner: {
            currentlyTestDrivingExpensify: "You're currently test driving Expensify",
            readyForTheRealThing: 'Ready for the real thing?',
            getStarted: 'Get started',
        },
        employeeInviteMessage: (name: string) =>
            `# ${name} invited you to test drive Expensify\nHey! I just got us *3 months free* to test drive Expensify, the fastest way to do expenses.\n\nHere’s a *test receipt* to show you how it works:`,
    },
    export: {
        downloadStatementPDF: 'Download statement',
        basicExport: 'Basic export',
        currentView: 'Current view',
        currentViewGroupsOnly: 'Current view (groups only)',
        expensifyCardSettlements: 'Expensify Card settlements',
        reportLevelExport: 'All Data - report level',
        expenseLevelExport: 'All Data - expense level',
        multipleTaxExport: 'Canadian Multiple Tax Export',
        reconciliationAllExpenses: 'Reconciliation - All Expenses',
        exportInProgress: 'Export in progress',
        conciergeWillSend: 'Concierge will send you the file shortly.',
        convertedCurrency: 'Converted currency',
        taxCurrency: 'Tax currency',
        totalPerAttendeeCurrency: 'Per attendee currency',
        reportCurrency: 'Report currency',
        reimbursableCurrency: 'Reimbursable currency',
        nonReimbursableCurrency: 'Non-reimbursable currency',
        debitedCurrency: 'Debited currency',
        reimbursedCurrency: 'Reimbursed currency',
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
        truncatedBody: 'Heads up! This export was too large and has been limited to the first 50,000 reports that matched your search.',
        downloadFile: 'Download file',
        failedTitle: 'Export failed',
        csvFailedBody: 'Your export could not be completed. Please try again later.',
        pdfFailedBody: 'Your file could not be generated. Try again, or reach out to Concierge for help.',
        receiptsFailedBody: 'Your receipts could not be downloaded. Please try again later.',
        noReceiptsTitle: 'No receipts to download',
        noReceiptsBody: 'None of the expenses on this report have downloadable receipts.',
        receiptsPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} receipts were exported successfully. If it didn't automatically download, use the button below.`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Close',
    },
    bulkAction: {
        approvingTitle: 'Approving reports...',
        unapprovingTitle: 'Unapproving reports...',
        submittingTitle: 'Submitting reports...',
        payingTitle: 'Marking reports as paid...',
        payingWithBankTitle: 'Paying reports...',
        holdingTitle: 'Holding expenses...',
        unholdingTitle: 'Unholding expenses...',
        rejectingTitle: 'Rejecting expenses...',
        deletingTitle: 'Deleting reports...',
        deletingExpensesTitle: 'Deleting expenses...',
        runningBody: "Wait a few minutes, or Concierge can message you when it's done.",
        changingWorkspaceTitle: 'Moving reports...',
        sendFromConcierge: "Message me when it's done",
        conciergeTitle: 'You bet!',
        conciergeBody: "Concierge will message you when it's done.",
        goToConcierge: 'Go to Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Approved ${doneCount} of ${count} report`,
            other: `Approved ${doneCount} of ${count} reports`,
        }),
        unapprovedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Unapproved ${doneCount} of ${count} report`,
            other: `Unapproved ${doneCount} of ${count} reports`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Submitted ${doneCount} of ${count} report`,
            other: `Submitted ${doneCount} of ${count} reports`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Marked ${doneCount} of ${count} report as paid`,
            other: `Marked ${doneCount} of ${count} reports as paid`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Paid ${doneCount} of ${count} report`,
            other: `Paid ${doneCount} of ${count} reports`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Held expenses on ${doneCount} of ${count} report`,
            other: `Held expenses on ${doneCount} of ${count} reports`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Unheld expenses on ${doneCount} of ${count} report`,
            other: `Unheld expenses on ${doneCount} of ${count} reports`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Rejected expenses on ${doneCount} of ${count} report`,
            other: `Rejected expenses on ${doneCount} of ${count} reports`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Deleted ${doneCount} of ${count} report`,
            other: `Deleted ${doneCount} of ${count} reports`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Deleted expenses on ${doneCount} of ${count} report`,
            other: `Deleted expenses on ${doneCount} of ${count} reports`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Changed workspace on ${doneCount} of ${count} report`,
            other: `Changed workspace on ${doneCount} of ${count} reports`,
        }),
        noReportsTitle: 'No matching reports',
        noReportsBody: 'None of the reports you selected needed this action.',
        notApprovedBody: ({count}: {count: number}) => ({
            one: "1 report couldn't be approved.",
            other: `${count} reports couldn't be approved.`,
        }),
        notUnapprovedBody: ({count}: {count: number}) => ({
            one: "1 report couldn't be unapproved.",
            other: `${count} reports couldn't be unapproved.`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: "1 report couldn't be submitted.",
            other: `${count} reports couldn't be submitted.`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: "1 report couldn't be paid.",
            other: `${count} reports couldn't be paid.`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: "1 report wasn't paid through the bank account because it's non-reimbursable or has a total amount of zero or less. You can manually mark it as paid if you'd prefer.",
            other: `${count} reports weren't paid through the bank account because they are either non-reimbursable or have a total amount of zero or less. You can manually mark them as paid if you'd prefer.`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: "1 report wasn't paid because the bank account needs global reimbursements set up first.",
            other: `${count} reports weren't paid because the bank account needs global reimbursements set up first.`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: "1 report wasn't paid because the member's bank account isn't set up for global reimbursements yet.",
            other: `${count} reports weren't paid because the members' bank accounts aren't set up for global reimbursements yet.`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: "1 report wasn't paid because it's paid out in another currency. Pay it from the report to confirm the exchange rate.",
            other: `${count} reports weren't paid because they're paid out in another currency. Pay each one from the report to confirm the exchange rate.`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: "Expenses on 1 report couldn't be held.",
            other: `Expenses on ${count} reports couldn't be held.`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: "Expenses on 1 report couldn't be unheld.",
            other: `Expenses on ${count} reports couldn't be unheld.`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: "Expenses on 1 report couldn't be rejected.",
            other: `Expenses on ${count} reports couldn't be rejected.`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: "1 report couldn't be deleted.",
            other: `${count} reports couldn't be deleted.`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: "1 report couldn't be moved.",
            other: `${count} reports couldn't be moved.`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: "Expenses on 1 report couldn't be deleted.",
            other: `Expenses on ${count} reports couldn't be deleted.`,
        }),
        viewUnreportedExpenses: 'View unreported expenses',
        failedTitle: 'Something went wrong',
        failedBody: 'This action could not be started. Please try again later.',
    },
    domain: {
        notVerified: 'Not verified',
        accountMergeRequests: 'Account merge requests',
        retry: 'Retry',
        requestSent: 'Request sent',
        requestAccessError: "We couldn't send your request. Please try again.",
        verifyDomain: {
            title: 'Verify domain',
            beforeProceeding: ({domainName}: {domainName: string}) => `Before proceeding, verify that you own <strong>${domainName}</strong> by updating its DNS settings.`,
            accessYourDNS: ({domainName}: {domainName: string}) => `Access your DNS provider and open DNS settings for <strong>${domainName}</strong>.`,
            addTXTRecord: 'Add the following TXT record:',
            saveChanges: 'Save changes and return here to verify your domain.',
            youMayNeedToConsult: `You may need to consult your organization's IT department to complete verification. <a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">Learn more</a>.`,
            warning: 'After verification, all Expensify members on your domain will receive an email that their account will be managed under your domain.',
            codeFetchError: 'Couldn’t fetch verification code',
            genericError: "We couldn't verify your domain. Please try again and reach out to Concierge if the problem persists.",
        },
        domainVerified: {
            title: 'Domain verified',
            header: 'Wooo! Your domain has been verified',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>The domain <strong>${domainName}</strong> has been successfully verified and you can now set up SAML and other security features.</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'SAML Single Sign-On (SSO)',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text><a href="${CONST.SAML_HELP_URL}">SAML SSO</a> is a security feature that gives you more control over how members with <strong>${domainName}</strong> emails log into Expensify. To enable it, you'll need to verify yourself as an authorized company admin.</muted-text>`,
            fasterAndEasierLogin: 'Faster and easier login',
            moreSecurityAndControl: 'More security and control',
            onePasswordForAnything: 'One password for everything',
        },
        goToDomain: 'Go to domain',
        samlLogin: {
            title: 'SAML login',
            subtitle: `<muted-text>Configure member sign-in with <a href="${CONST.SAML_HELP_URL}">SAML Single Sign-On (SSO)</a>.</muted-text>`,
            enableSamlLogin: 'Enable SAML login',
            allowMembers: 'Allow members to log in with SAML.',
            requireSamlLogin: 'Require SAML login',
            anyMemberWillBeRequired: 'Any member signed in with a different method will be required to re-authenticate using SAML.',
            enableError: "Couldn't update SAML enablement setting",
            requireError: "Couldn't update SAML requirement setting",
            disableSamlRequired: 'Disable SAML required',
            oktaWarningPrompt: 'Are you sure? This will also disable Okta SCIM.',
            requireWithEmptyMetadataError: 'Please add Identity Provider metadata below to enable',
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>Please disable <a href="${twoFactorAuthSettingsUrl}">force two-factor authentication</a> to enable SAML login.</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'SAML configuration details',
            subtitle: 'Use these details to get SAML set up.',
            identityProviderMetadata: 'Identity Provider Metadata',
            entityID: 'Entity ID',
            nameIDFormat: 'Name ID Format',
            loginUrl: 'Login URL',
            acsUrl: 'ACS (Assertion Consumer Service) URL',
            logoutUrl: 'Logout URL',
            sloUrl: 'SLO (Single Logout) URL',
            serviceProviderMetaData: 'Service Provider MetaData',
            oktaScimToken: 'Okta SCIM Token',
            revealToken: 'Reveal token',
            fetchError: "Couldn't fetch SAML configuration details",
            setMetadataGenericError: "Couldn't set SAML MetaData",
        },
        accessRestricted: {
            headerTitle: 'Access restricted',
            title: 'Verification required',
            description: (domainName: string) =>
                `<muted-text><centered-text>Please verify yourself as an authorized company administrator for <strong>${domainName}</strong> or request access from existing admins.</centered-text></muted-text>`,
            requestAdminAccess: 'Request admin access',
            verifyYourself: 'Verify yourself',
        },
        addDomain: {
            title: 'Add domain',
            subtitle: 'Enter the name of the private domain you want to access (e.g. expensify.com).',
            domainName: 'Domain name',
            newDomain: 'New domain',
            alreadyHaveAccessError: 'This domain already exists in your account.',
        },
        domainAlreadyExists: {
            headerTitle: 'Domain exists',
            title: 'Domain already set up. Request access?',
            description: 'Someone already set this domain up in Expensify. Want to request admin access?',
            requestAccess: 'Ask for admin access',
        },
        domainAdded: {
            title: 'Domain added',
            description: "Next, you'll need to verify ownership of the domain and adjust your security settings.",
            configure: 'Configure',
        },
        enhancedSecurity: {
            title: 'Enhanced security',
            subtitle: 'Require members on your domain to log in via single sign-on, restrict workspace creation, and more.',
            enable: 'Enable',
        },
        domainAdmins: 'Domain admins',
        admins: {
            title: 'Admins',
            findAdmin: 'Find admin',
            primaryContact: 'Primary contact',
            primaryContactDescription: ({domainName, billPayAddress}: {domainName: string; billPayAddress: string}) =>
                `The primary contact is the main point of contact for ${domainName} and will receive bills sent to this domain's bill pay address ${billPayAddress}`,
            addPrimaryContact: 'Add primary contact',
            setPrimaryContactError: 'Unable to set primary contact. Please try again later.',
            consolidatedDomainBilling: 'Consolidated domain billing',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>When enabled, the primary contact will pay for all workspaces owned by <strong>${domainName}</strong> members and receive all billing receipts.</muted-text-label></comment>`,
            consolidatedDomainBillingError: "Consolidated domain billing couldn't be changed. Please try again later.",
            consolidatedDomainBillingLockedMessage: 'Only the primary contact can turn on consolidated domain billing. To turn it on, make yourself the primary contact first.',
            primaryContactConsolidatedBillingMessage: (domainName: string) =>
                `<muted-text>Consolidated domain billing is on, so you can only make yourself the primary contact. The primary contact pays for all workspaces owned by <strong>${domainName}</strong> members.</muted-text>`,
            primaryContactPaymentCardTitle: 'Enter your payment card to become the primary contact',
            consolidatedBillingPaymentCardTitle: 'Enter your payment card to turn on consolidated domain billing',
            paymentCardSuccessTitle: 'Woohoo! All set.',
            primaryContactSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>You're now the primary contact for <strong>${domainName}</strong>. Your card will pay for all workspaces owned by its members.</centered-text></muted-text>`,
            consolidatedBillingSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>Consolidated domain billing is on for <strong>${domainName}</strong>. Your card will pay for all workspaces owned by its members.</centered-text></muted-text>`,
            primaryContactNoCardMobileMessage: 'To become the primary contact with consolidated domain billing on, first add a payment card. You can’t add a payment card in the mobile app.',
            consolidatedBillingNoCardMobileMessage: 'To turn on consolidated domain billing, first add a payment card. You can’t add a payment card in the mobile app.',
            addAdmin: 'Add admin',
            addAdminError: 'Unable to add this member as an admin. Please try again.',
            requests: 'Requests',
            approveRequestError: 'Unable to approve this request. Please try again.',
            declineRequestError: 'Unable to deny this request. Please try again.',
            revokeAdminAccess: 'Revoke admin access',
            cantRevokeAdminAccess: "Can't revoke admin access from the technical contact",
            error: {
                removeAdmin: 'Unable to remove this user as an Admin. Please try again.',
                removeDomain: 'Unable to remove this domain. Please try again.',
                removeDomainNameInvalid: 'Please enter your domain name to reset it.',
            },
            resetDomain: 'Reset domain',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `Please type <strong>${domainName}</strong> to confirm the domain reset.`,
            enterDomainName: 'Enter your domain name here',
            resetDomainInfo: `This action is <strong>permanent</strong> and the following data will be deleted: <br/> <bullet-list><bullet-item>Company card connections and any unreported expenses from those cards</bullet-item><bullet-item>SAML and group settings</bullet-item><bullet-item>Travel data and access to Expensify Travel</bullet-item></bullet-list> All accounts, workspaces, reports, expenses, and other data will remain. <br/><br/>Note: You can clear this domain from your domains list by removing the associated email from your <a href="#">contact methods</a>.`,
        },
        domainMembers: 'Domain members',
        members: {
            title: 'Members',
            accountMergeRequestDenied: 'Account merge denied.',
            accountMergeRequestApproved: 'Account merge approved.',
            findMember: 'Find member',
            addMember: 'Add member',
            emptyMembers: {
                title: 'No members in this group',
                subtitle: 'Add a member or try changing the filter above.',
            },
            allMembers: 'All members',
            email: 'Email address',
            closeAccountPrompt: 'Are you sure? This action is permanent.',
            forceCloseAccount: () => ({
                one: 'Force close account',
                other: 'Force close accounts',
            }),
            safeCloseAccount: () => ({
                one: 'Close account safely',
                other: 'Close accounts safely',
            }),
            closeAccountInfo: () => ({
                one: 'We recommend closing the account safely to skip closing it in case there are: <bullet-list><bullet-item>Pending approvals</bullet-item><bullet-item>Active reimbursements</bullet-item><bullet-item>No alternative login methods</bullet-item></bullet-list>Otherwise, you can ignore the safety precautions above and force close the selected account.',
                other: 'We recommend closing the accounts safely to skip closing it in case there are: <bullet-list><bullet-item>Pending approvals</bullet-item><bullet-item>Active reimbursements</bullet-item><bullet-item>No alternative login methods</bullet-item></bullet-list>Otherwise, you can ignore the safety precautions above and force close the selected accounts.',
            }),
            closeAccount: () => ({
                one: 'Close account',
                other: 'Close accounts',
            }),
            moveToGroup: 'Move to group',
            noBulkActionsAvailable: 'No options available for the selected rows.',
            domainGroup: 'Domain group',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: 'Choose where to move 1 member.',
                other: `Choose where to move ${count} members.`,
            }),
            chooseWhereToMoveName: ({name}: {name: string}) => `Choose where to move ${name}.`,
            error: {
                addMember: 'Unable to add this member. Please try again.',
                removeMember: 'Unable to remove this user. Please try again.',
                moveMember: 'Unable to move this member. Please try again.',
                vacationDelegate: 'Unable to set this user as a vacation delegate. Please try again.',
                moveMemberNotPolicyAdmin:
                    'Cannot move member to the domain group. You must be a Policy Admin for the Preferred Policy set on the domain group you are trying to move this user to.',
            },
            cannotSetVacationDelegateForMember: (email: string) => `You can't set a vacation delegate for ${email} because they're currently the delegate for the following members:`,

            reportSuspiciousActivityPrompt: (email: string) =>
                `Are you sure? This will lock <strong>${email}'s</strong> account. <br /><br /> Our team will then review the account and remove any unauthorized access. To regain access, they'll need to work with Concierge.`,
            signOutAllDevicesConfirmation: 'This will sign out this member on every device. They’ll need to sign in again to use Expensify.',
            signOutAllDevicesError: 'We couldn’t sign out this member. Please try again.',
            signOutAllDevicesSuccess: 'This member has been signed out on all devices.',
            reportSuspiciousActivityConfirmationPrompt: 'We’ll review the account to verify it’s safe to unlock and reach out via Concierge with any questions.',
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) => `<muted-text>Verify your domain for more control over <strong>${domainName}</strong> members in Expensify.</muted-text>`,
                controlPolicyCreation: 'Restrict workspace creation',
                enableSamlSso: 'Enable SAML SSO',
                enforce2FA: 'Enforce 2FA',
            },
        },
        common: {
            settings: 'Settings',
            forceTwoFactorAuth: 'Force two-factor authentication',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) =>
                `<muted-text>Please disable <a href="${samlPageUrl}">SAML</a> to force two-factor authentication.</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>Require two-factor authentication for all members of this domain. Domain members will be prompted to set up two-factor authentication on their account when they sign in.</muted-text>`,
            forceTwoFactorAuthError: "Force two-factor authentication couldn't be changed. Please try again later.",
            resetTwoFactorAuth: 'Reset two-factor authentication',
            error: "Couldn't save this change. Please try again.",
            neverMind: 'Never mind',
        },
        groups: {
            title: 'Groups',
            memberCount: () => {
                return {
                    one: '1 member',
                    other: (count: number) => `${count} members`,
                };
            },
            defaultGroup: 'Default group for new members',
            defaultGroupPrompt: (currentName: string, newName: string) =>
                `Are you sure you want to make ${newName} the default group? New members will be invited to this group instead of the previous default group (${currentName}). `,
            makeDefault: 'Make default',
            createGroupError: 'Unable to create this group. Please try again.',
            permissions: 'Group permissions',
            createNewGroupButton: 'New group',
            createGroupSubmitButton: 'Create group',
            expensifyCardPreferredWorkspace: 'Card preferred workspace',
            expensifyCardPreferredWorkspaceDescription:
                'All Expensify Card and company card transactions will be created on the Card Preferred Workspace instead of the Preferred Workspace. Enabling this feature will override the Preferred Workspace setting for card transactions only.',
            strictlyEnforceWorkspaceRules: 'Strictly enforce workspace rules',
            strictlyEnforceWorkspaceRulesDescription: 'All workspace rules must be met before submitting a report. No manual exceptions allowed.',
            restrictExpenseWorkspaceCreation: 'Restrict expense workspace creation/removal',
            restrictExpenseWorkspaceCreationDescription:
                'Prevent members from being able to create an expense workspace or remove themselves from an expense workspace. This is useful for preventing people from using Expensify to submit reports for use outside your domain when combined with strict workspace enforcement.',
            deleteGroup: 'Delete Group',
            deleteGroupDangerConfirmationModal: 'Delete Group',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) =>
                `Are you sure? This will reassign all members to the default group (${defaultGroupName}) and can't be undone.`,
            deleteGroupError: 'Unable to delete this group. Please try again.',
            preferredWorkspace: 'Preferred Workspace',
            preferredWorkspaceDescription: (enabled: boolean) => `All new reports and expenses will be created on ${enabled ? 'selected preferred' : 'this'} workspace.`,
            preferredWorkspaceSelectDescription: 'All new expenses and reports will be created on this workspace.',
            noWorkspacesMessage: 'There are no workspaces on this domain. A workspace is required to enable this restriction.',
            verifyDomainForPreferredWorkspaceMessage: 'Verify your domain to set a preferred workspace.',
            restrictDefaultLoginSelection: 'Restrict default login selection',
            restrictDefaultLoginSelectionDescription: 'Prevent members from changing their login email away from their company domain to avoid policy restrictions.',
            expensifyCardPreferredWorkspaceDisabledMessage:
                'To enable this setting, please first enable a preferred workspace and set up an Expensify Card or a company card feed on your domain.',
            findGroup: 'Find group',
        },
    },
};

// IMPORTANT: This line is manually replaced in generate translation files by scripts/generateTranslations.ts,
// so if you change it here, please update it there as well.
export default translations satisfies TranslationDeepObject<typeof translations>;
