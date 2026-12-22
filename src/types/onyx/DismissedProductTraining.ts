import CONST from '@src/CONST';

const {
    CONCIERGE_LHN_GBR,
    OUTSTANDING_FILTER,
    ACCOUNT_SWITCHER,
    SCAN_TEST_DRIVE_CONFIRMATION,
    MULTI_SCAN_EDUCATIONAL_MODAL,
    GPS_TOOLTIP,
    HAS_FILTER_NEGATION,
    MILEAGE_RATE_AUTO_UPDATED,
    MARK_ALL_AS_READ,
    CONNECTIONS_MOVED,
    FLAT_NAV_ANNOUNCEMENT,
    FLAT_NAV_MORE_TOOLTIP,
    REQUIRE_FIELDS_RULE_RECEIPT_COUPLING_TOOLTIP,
    REQUIRE_FIELDS_RULE_ITEMIZED_RECEIPT_COUPLING_TOOLTIP,
} = CONST.PRODUCT_TRAINING_TOOLTIP_NAMES;

/**
 * This type is used to store the timestamp of when the user dismisses a product training ui elements.
 */
type DismissedProductTrainingElement = {
    /** The timestamp of when the user dismissed the product training element. */
    timestamp: string;

    /** The method of how the user dismissed the product training element, click or x. */
    dismissedMethod: 'click' | 'x';
};
/**
 * This type is used to store the timestamp of when the user dismisses a product training ui elements.
 */
type DismissedProductTraining = {
    /**
     * When user dismisses the nudgeMigration Welcome Modal, we store the timestamp here.
     */
    [CONST.MIGRATED_USER_WELCOME_MODAL]: DismissedProductTrainingElement;

    // TODO: CONCIERGE_LHN_GBR tooltip will be replaced by a tooltip in the #admins room
    // https://github.com/Expensify/App/issues/57045#issuecomment-2701455668
    /**
     * When user dismisses the conciergeLHNGBR product training tooltip, we store the timestamp here.
     */
    [CONCIERGE_LHN_GBR]: DismissedProductTrainingElement;

    /**
     * When user dismisses the outstanding filter product training tooltip, we store the timestamp here.
     */
    [OUTSTANDING_FILTER]: DismissedProductTrainingElement;

    /**
     * When user dismisses the accountSwitcher product training tooltip, we store the timestamp here.
     */
    [ACCOUNT_SWITCHER]: DismissedProductTrainingElement;

    /**
     * When user dismisses the test drive on confirmation page product training tooltip, we store the timestamp here.
     */
    [SCAN_TEST_DRIVE_CONFIRMATION]: DismissedProductTrainingElement;

    /**
     * When user dismisses the MultiScan product training tooltip, we store the timestamp here.
     */
    [MULTI_SCAN_EDUCATIONAL_MODAL]: DismissedProductTrainingElement;

    /**
     * When user dismisses the ChangeReportPolicy feature training modal, we store the timestamp here.
     */
    [CONST.CHANGE_POLICY_TRAINING_MODAL]: DismissedProductTrainingElement;

    /** The first Merge Reports suggestion has been shown for this account. */
    [CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL]: DismissedProductTrainingElement;

    /**
     * When user dismisses the agents rules promo banner, we store the timestamp here.
     */
    [CONST.AGENTS_RULES_BANNER]: DismissedProductTrainingElement;

    /**
     * When user dismisses the new workspace roles banner on the Members page, we store the timestamp here.
     */
    [CONST.NEW_WORKSPACE_ROLES_BANNER]: DismissedProductTrainingElement;

    /**
     * When user dismisses the Wallet global reimbursements banner, or starts global reimbursements onboarding, we store the timestamp here.
     */
    [CONST.WISE_GLOBAL_REIMBURSEMENTS_WALLET_BANNER]: DismissedProductTrainingElement;

    /**
     * When user dismisses the Workspace Workflows global reimbursements banner, or starts global reimbursements onboarding, we store the timestamp here.
     */
    [CONST.WISE_GLOBAL_REIMBURSEMENTS_WORKSPACE_BANNER]: DismissedProductTrainingElement;

    /**
     * When user dismisses the GPS tooltip, we store the timestamp here.
     */
    [GPS_TOOLTIP]: DismissedProductTrainingElement;

    /**
     * When user dismisses the Has filter negation tooltip, we store the timestamp here.
     */
    [HAS_FILTER_NEGATION]: DismissedProductTrainingElement;

    /**
     * When user dismisses the mileage rate auto-updated tooltip, we store the timestamp here.
     */
    [MILEAGE_RATE_AUTO_UPDATED]: DismissedProductTrainingElement;

    /**
     * When user dismisses the mark all as read tooltip, we store the timestamp here.
     */
    [MARK_ALL_AS_READ]: DismissedProductTrainingElement;

    /**
     * Retained for accounts that dismissed the removed Account navigation tooltip.
     */
    accountMovedToTopBar?: DismissedProductTrainingElement;

    /**
     * When user dismisses the tooltip pointing at the Connections item in the workspace menu, we store the timestamp here.
     */
    [CONNECTIONS_MOVED]: DismissedProductTrainingElement;

    /**
     * When user dismisses the announcement of the flat navigation anchored to the wide navigation bar, we store the timestamp here.
     */
    [FLAT_NAV_ANNOUNCEMENT]: DismissedProductTrainingElement;

    /**
     * When user dismisses the tooltip over the More tab of the flat navigation tab bar, we store the timestamp here.
     */
    [FLAT_NAV_MORE_TOOLTIP]: DismissedProductTrainingElement;

    /**
     * When user dismisses the require fields rule tooltip explaining why Receipt is locked while
     * Itemized receipt is required, we store the timestamp here.
     */
    [REQUIRE_FIELDS_RULE_RECEIPT_COUPLING_TOOLTIP]: DismissedProductTrainingElement;

    /**
     * When user dismisses the require fields rule tooltip explaining why Itemized receipt is locked
     * while Receipt is waived, we store the timestamp here.
     */
    [REQUIRE_FIELDS_RULE_ITEMIZED_RECEIPT_COUPLING_TOOLTIP]: DismissedProductTrainingElement;
};

export default DismissedProductTraining;
