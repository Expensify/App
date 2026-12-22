import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';
import Icon from '@components/Icon';
import {loadExpensifyIconsChunk} from '@components/Icon/ExpensifyIconLoader';
import {loadIllustrationsChunk} from '@components/Icon/IllustrationLoader';
import {PressableWithoutFeedback} from '@components/Pressable';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import {isGroupPolicy} from '@libs/PolicyUtils';
import {generateReportID, getWorkspaceChats} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {getSpan, startSpan} from '@libs/telemetry/activeSpans';

import variables from '@styles/variables';

import Tab from '@userActions/Tab';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxCollection} from 'react-native-onyx';

import React, {useEffect, useState} from 'react';
import {Platform, View} from 'react-native';
import Onyx from 'react-native-onyx';

type FloatingCameraButtonProps = {
    /** Where the button sits. Without it the button floats over the corner the tab bar leaves free. */
    style?: StyleProp<ViewStyle>;

    /** Styles for the round button itself, for a place that draws it at another size */
    buttonStyle?: StyleProp<ViewStyle>;
};

type BaseFloatingCameraButtonProps = FloatingCameraButtonProps & {
    icon: IconAsset;
};

function BaseFloatingCameraButton({icon, style, buttonStyle}: BaseFloatingCameraButtonProps) {
    const {textLight, success} = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {accountID} = useCurrentUserPersonalDetails();

    useEffect(() => {
        loadIllustrationsChunk().catch(() => {});
        loadExpensifyIconsChunk().catch(() => {});
    }, []);

    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [activePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);
    const [reportID] = useState(() => generateReportID());

    const policyChatForActivePolicySelector = (reports: OnyxCollection<OnyxTypes.Report>) => {
        if (isEmptyObject(activePolicy) || !isGroupPolicy(activePolicy)) {
            return undefined;
        }
        const policyChatsForActivePolicy = getWorkspaceChats(activePolicyID, [accountID], reports);
        return policyChatsForActivePolicy.at(0);
    };
    const [policyChatForActivePolicy] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: policyChatForActivePolicySelector});

    const startScan = async () => {
        const [session, draftTransactions, userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, amountOwed] = await Onyx.multiGet([
            ONYXKEYS.SESSION,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
        ]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
        interceptAnonymousUser(() => {
            if (policyChatForActivePolicy?.policyID && shouldRestrictUserBillableActions(activePolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policyChatForActivePolicy.policyID));
                return;
            }

            const quickActionReportID = policyChatForActivePolicy?.reportID ?? reportID;

            startSpan(CONST.TELEMETRY.SPAN_ENTRY_TO_SCAN, {
                name: CONST.TELEMETRY.SPAN_ENTRY_TO_SCAN,
                op: CONST.TELEMETRY.SPAN_ENTRY_TO_SCAN,
                attributes: {
                    [CONST.TELEMETRY.ATTRIBUTE_REPORT_ID]: quickActionReportID,
                    [CONST.TELEMETRY.ATTRIBUTE_PLATFORM]: Platform.OS,
                    [CONST.TELEMETRY.ATTRIBUTE_SOURCE]: 'camera_fab',
                },
            });
            startSpan(CONST.TELEMETRY.SPAN_ENTRY_TO_SCAN_NAVIGATION, {
                name: CONST.TELEMETRY.SPAN_ENTRY_TO_SCAN_NAVIGATION,
                op: CONST.TELEMETRY.SPAN_ENTRY_TO_SCAN_NAVIGATION,
                parentSpan: getSpan(CONST.TELEMETRY.SPAN_ENTRY_TO_SCAN),
            });

            Tab.setSelectedTab(CONST.TAB.IOU_REQUEST_TYPE, CONST.IOU.REQUEST_TYPE.SCAN);
            startMoneyRequest(CONST.IOU.TYPE.CREATE, quickActionReportID, draftTransactionIDs, CONST.IOU.REQUEST_TYPE.SCAN, !!policyChatForActivePolicy?.reportID, undefined, true);
        }, session);
    };

    return (
        <PressableWithoutFeedback
            style={[
                styles.navigationTabBarFABItem,
                styles.ph0,
                // Prevent text selection on touch devices (e.g. on long press)
                canUseTouchScreen() && styles.userSelectNone,
                style ?? styles.floatingCameraButton,
            ]}
            accessibilityLabel={translate('sidebarScreen.fabScanReceiptExplained')}
            onPress={startScan}
            role={CONST.ROLE.BUTTON}
            testID="floating-camera-button"
            sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLOATING_CAMERA_BUTTON}
        >
            <View
                style={[styles.floatingActionButton, isFloatingButtonGlassAvailable && styles.floatingActionButtonGlass, buttonStyle]}
                testID="floating-camera-button-container"
            >
                <FloatingButtonGlass
                    tintColor={success}
                    tintOpacity={variables.floatingCameraButtonGlassTintOpacity}
                />
                <Icon
                    fill={textLight}
                    src={icon}
                    width={variables.iconSizeNormal}
                    height={variables.iconSizeNormal}
                />
            </View>
        </PressableWithoutFeedback>
    );
}

export default BaseFloatingCameraButton;
export type {FloatingCameraButtonProps};
