import {dismissProductTraining} from '@libs/actions/Welcome';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';

import type {ValueOf} from 'type-fest';

const {
    CONCIERGE_LHN_GBR,
    OUTSTANDING_FILTER,
    ACCOUNT_SWITCHER,
    SCAN_TEST_DRIVE_CONFIRMATION,
    GPS_TOOLTIP,
    HAS_FILTER_NEGATION,
    MILEAGE_RATE_AUTO_UPDATED,
    MARK_ALL_AS_READ,
    CONNECTIONS_MOVED,
    FLAT_NAV_ANNOUNCEMENT,
    FLAT_NAV_MORE_TOOLTIP,
} = CONST.PRODUCT_TRAINING_TOOLTIP_NAMES;

type ProductTrainingTooltipName = Exclude<
    ValueOf<typeof CONST.PRODUCT_TRAINING_TOOLTIP_NAMES>,
    | typeof CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.MULTI_SCAN_EDUCATIONAL_MODAL
    | typeof CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.REQUIRE_FIELDS_RULE_RECEIPT_COUPLING_TOOLTIP
    | typeof CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.REQUIRE_FIELDS_RULE_ITEMIZED_RECEIPT_COUPLING_TOOLTIP
>;

type ShouldShowConditionProps = {
    shouldUseNarrowLayout: boolean;
    isUserPolicyEmployee: boolean;
    isUserPolicyAdmin: boolean;
    hasBeenAddedToNudgeMigration: boolean;
    isUserInPaidPolicy: boolean;
};

type TooltipData = {
    content: TranslationPaths | (() => TranslationPaths);
    onHideTooltip: (isDismissedUsingCloseButton?: boolean) => void;
    name: ProductTrainingTooltipName;
    priority: number;
    shouldShow: (props: ShouldShowConditionProps) => boolean;

    /**
     * How long a dismissal suppresses the tooltip, in milliseconds. Omit it for tooltips that are dismissed
     * permanently, which is the default.
     */
    reappearsAfterMs?: number;
};

const TOOLTIPS: Record<ProductTrainingTooltipName, TooltipData> = {
    [CONCIERGE_LHN_GBR]: {
        content: 'productTrainingTooltip.conciergeLHNGBR',
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(CONCIERGE_LHN_GBR, isDismissedUsingCloseButton),
        name: CONCIERGE_LHN_GBR,
        priority: 1300,
        // TODO: CONCIERGE_LHN_GBR tooltip will be replaced by a tooltip in the #admins room
        // https://github.com/Expensify/App/issues/57045#issuecomment-2701455668
        shouldShow: () => false,
    },
    [ACCOUNT_SWITCHER]: {
        content: 'productTrainingTooltip.accountSwitcher',
        onHideTooltip: () => dismissProductTraining(ACCOUNT_SWITCHER),
        name: ACCOUNT_SWITCHER,
        priority: 1600,
        shouldShow: () => true,
    },
    [OUTSTANDING_FILTER]: {
        content: 'productTrainingTooltip.outstandingFilter',
        onHideTooltip: () => dismissProductTraining(OUTSTANDING_FILTER),
        name: OUTSTANDING_FILTER,
        priority: 1925,
        shouldShow: ({isUserPolicyAdmin}) => isUserPolicyAdmin,
    },
    [SCAN_TEST_DRIVE_CONFIRMATION]: {
        content: 'productTrainingTooltip.scanTestDriveTooltip',
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(SCAN_TEST_DRIVE_CONFIRMATION, isDismissedUsingCloseButton),
        name: SCAN_TEST_DRIVE_CONFIRMATION,
        priority: 1200,
        shouldShow: () => true,
    },
    [GPS_TOOLTIP]: {
        content: 'productTrainingTooltip.gpsTooltip',
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(GPS_TOOLTIP, isDismissedUsingCloseButton),
        name: GPS_TOOLTIP,
        priority: 800,
        shouldShow: () => true,
    },
    [HAS_FILTER_NEGATION]: {
        content: 'productTrainingTooltip.hasFilterNegation',
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(HAS_FILTER_NEGATION, isDismissedUsingCloseButton),
        name: HAS_FILTER_NEGATION,
        priority: 1000,
        shouldShow: () => true,
    },
    [MILEAGE_RATE_AUTO_UPDATED]: {
        content: 'productTrainingTooltip.mileageRateAutoUpdated',
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(MILEAGE_RATE_AUTO_UPDATED, isDismissedUsingCloseButton),
        name: MILEAGE_RATE_AUTO_UPDATED,
        priority: 800,
        shouldShow: () => true,
    },
    [MARK_ALL_AS_READ]: {
        content: () => (canUseTouchScreen() ? 'productTrainingTooltip.markAllAsReadTouchScreen' : 'productTrainingTooltip.markAllAsRead'),
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(MARK_ALL_AS_READ, isDismissedUsingCloseButton),
        name: MARK_ALL_AS_READ,
        priority: 900,
        shouldShow: () => true,
        reappearsAfterMs: CONST.PRODUCT_TRAINING_TOOLTIP_REAPPEAR_WINDOW.SEVEN_DAYS,
    },
    [CONNECTIONS_MOVED]: {
        content: 'productTrainingTooltip.connectionsMoved',
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(CONNECTIONS_MOVED, isDismissedUsingCloseButton),
        name: CONNECTIONS_MOVED,
        priority: 1650,
        // The workspace menu limits it to members who can read Connections
        shouldShow: () => true,
    },
    [FLAT_NAV_ANNOUNCEMENT]: {
        content: 'flatNavAnnouncement.title',
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(FLAT_NAV_ANNOUNCEMENT, isDismissedUsingCloseButton),
        name: FLAT_NAV_ANNOUNCEMENT,
        priority: 2000,
        // The card points at the wide navigation bar, which a narrow layout does not draw.
        shouldShow: ({shouldUseNarrowLayout}) => !shouldUseNarrowLayout,
    },
    [FLAT_NAV_MORE_TOOLTIP]: {
        content: 'productTrainingTooltip.flatNavMore',
        onHideTooltip: (isDismissedUsingCloseButton = false) => dismissProductTraining(FLAT_NAV_MORE_TOOLTIP, isDismissedUsingCloseButton),
        name: FLAT_NAV_MORE_TOOLTIP,
        priority: 2000,
        // Only the tab bar of a narrow layout has a More tab.
        shouldShow: ({shouldUseNarrowLayout}) => shouldUseNarrowLayout,
    },
};

export default TOOLTIPS;
export type {ProductTrainingTooltipName};
