import DotIndicatorMessage from '@components/DotIndicatorMessage';
import GPSMapView from '@components/MapView/GPSMapView';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useLocalize from '@hooks/useLocalize';
import useMoneyRequestParticipantsPolicyTags from '@hooks/useMoneyRequestParticipantsPolicyTags';
import useMoneyRequestPolicyTagsForReport from '@hooks/useMoneyRequestPolicyTagsForReport';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicy from '@hooks/usePolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useReportAttributes from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useSelfDMReport from '@hooks/useSelfDMReport';
import useShowNotFoundPageInIOUStep from '@hooks/useShowNotFoundPageInIOUStep';
import useThemeStyles from '@hooks/useThemeStyles';

import {setGPSTransactionDraftData} from '@libs/actions/IOU/MoneyRequest';
import {init as initMapboxToken, stop as stopMapboxToken} from '@libs/actions/MapboxToken';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getGpsPoints, getGPSWaypoints, getStringifiedGPSCoordinates, getTrimmedGpsTrip, gpsPointsToMapboxCoordinates} from '@libs/GPSDraftDetailsUtils';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {generateReportID, isMoneyRequestReport as isMoneyRequestReportReportUtils, isPolicyExpenseChat as isPolicyExpenseChatUtils} from '@libs/ReportUtils';
import shouldUseDefaultExpensePolicyUtil from '@libs/shouldUseDefaultExpensePolicy';

import handleMoneyRequestStepDistanceNavigation from '@pages/iou/request/step/IOURequestStepDistance/handleMoneyRequestStepDistanceNavigation';
import StepScreenWrapper from '@pages/iou/request/step/StepScreenWrapper';
import withFullTransactionOrNotFound from '@pages/iou/request/step/withFullTransactionOrNotFound';
import withWritableReportOrNotFound from '@pages/iou/request/step/withWritableReportOrNotFound';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {hasSeenTourSelector} from '@src/selectors/Onboarding';
import {reportPreviewActionsSelector} from '@src/selectors/ReportAction';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type IOURequestStepDistanceGPSProps from './types';

import GPSButtons from './GPSButtons';
import useGPSWaypointMarkers from './useGPSWaypointMarkers';
import Waypoints from './Waypoints';

function IOURequestStepDistanceGPS({
    report,
    route: {
        params: {action, iouType, reportID, transactionID, reportActionID, backToReport},
    },
    transaction,
    currentUserPersonalDetails,
}: IOURequestStepDistanceGPSProps) {
    const styles = useThemeStyles();
    const delegateAccountID = useDelegateAccountID();

    const {translate, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {isOffline} = useNetwork();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isInLandscapeMode = useIsInLandscapeMode();

    const isArchived = useReportIsArchived(report?.reportID);
    const [gpsDraftDetails] = useOnyx(ONYXKEYS.GPS_DRAFT_DETAILS);
    const [skipConfirmation] = useOnyx(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${transactionID}`);
    const [personalDetails] = useAllPersonalDetails();
    const reportAttributesDerived = useReportAttributes();
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const selfDMReport = useSelfDMReport();
    const {policyForMovingExpenses} = usePolicyForMovingExpenses();
    const [mapboxAccessToken] = useOnyx(ONYXKEYS.MAPBOX_ACCESS_TOKEN);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const reportIDToCheck = isMoneyRequestReportReportUtils(report) ? report?.chatReportID : report?.reportID;
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportIDToCheck}`);
    const [chatReportPreviewActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportIDToCheck}`, {selector: reportPreviewActionsSelector});
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    const isCreatingNewRequest = !isEditing;

    const shouldShowNotFoundPage = useShowNotFoundPageInIOUStep(action, iouType, reportActionID, report, transaction);
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const personalPolicy = usePersonalPolicy();
    const policy = usePolicy(report?.policyID);
    const [reportPolicyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(report?.policyID)}`);

    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const currentUserAccountIDParam = currentUserPersonalDetails.accountID;
    const currentUserEmailParam = currentUserPersonalDetails.login ?? '';

    const shouldUseDefaultExpensePolicy = shouldUseDefaultExpensePolicyUtil(
        iouType,
        defaultExpensePolicy,
        amountOwed,
        userBillingGracePeriodEnds,
        ownerBillingGracePeriodEnd,
        currentUserAccountIDParam,
    );

    const unit = DistanceRequestUtils.getRate({
        transaction,
        policy: shouldUseDefaultExpensePolicy ? defaultExpensePolicy : policy,
        useTransactionDistanceUnit: isEditing,
        personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
    }).unit;

    const shouldSkipConfirmation = !skipConfirmation || !report?.reportID ? false : !(isArchived || isPolicyExpenseChatUtils(report));

    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const policyTagList = useMoneyRequestPolicyTagsForReport({report, currentUserAccountID: currentUserAccountIDParam});

    const {participants, participantsPolicyTags} = useMoneyRequestParticipantsPolicyTags({
        dateFnsLocale,
        currentUserAccountID: currentUserAccountIDParam,
        report,
        policy,
        personalDetails,
        conciergeReportID,
        isArchived,
        reportAttributesDerived,
        reportDraft,
        translate,
    });

    const navigateToNextStep = async () => {
        const [
            lastSelectedDistanceRates,
            quickAction,
            policyRecentlyUsedCurrencies,
            recentWaypoints,
            rules,
            introSelected,
            allTransactionDrafts,
            onboarding,
            conciergeChat,
            allReportNameValuePairs,
        ] = await Onyx.multiGet([
            ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES,
            ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            ONYXKEYS.RECENTLY_USED_CURRENCIES,
            ONYXKEYS.NVP_RECENT_WAYPOINTS,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            ONYXKEYS.NVP_ONBOARDING,
            `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
            ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
        ]);
        const gpsCoordinates = getStringifiedGPSCoordinates(gpsDraftDetails);
        const originalDistance = DistanceRequestUtils.convertDistanceUnit(gpsDraftDetails?.distanceInMeters ?? 0, unit);
        const modifiedDistance = gpsDraftDetails?.modifiedDistance !== undefined ? DistanceRequestUtils.convertDistanceUnit(gpsDraftDetails.modifiedDistance, unit) : undefined;
        const distanceForDisplay = modifiedDistance ?? originalDistance;

        setGPSTransactionDraftData(transactionID, gpsDraftDetails, distanceForDisplay, unit);

        const waypoints = getGPSWaypoints(gpsDraftDetails);
        const optimisticTransactionID = rand64();
        const optimisticChatReportID = selfDMReport?.reportID ?? generateReportID();

        handleMoneyRequestStepDistanceNavigation({
            isVendorMatchingBetaEnabled,
            getCurrencyDecimals,
            iouType,
            action,
            report,
            isDraftChatReport: !!reportDraft,
            policy,
            transaction,
            reportID,
            transactionID,
            personalDetails,
            waypoints,
            currentUserLogin: currentUserEmailParam,
            currentUserAccountID: currentUserAccountIDParam,
            currentUserPersonalDetails,
            currentUserLocalCurrency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
            backToReport,
            shouldSkipConfirmation,
            defaultExpensePolicy,
            isArchivedExpenseReport: isArchived,
            isAutoReporting: !!personalPolicy?.autoReporting,
            isASAPSubmitBetaEnabled,
            transactionViolations,
            lastSelectedDistanceRates,
            translate,
            quickAction,
            policyRecentlyUsedCurrencies,
            introSelected,
            isOffline,
            gpsCoordinates,
            gpsDistance: originalDistance,
            gpsModifiedDistance: modifiedDistance,
            selfDMReport,
            policyForMovingExpenses,
            recentWaypoints,
            unit,
            personalOutputCurrency: personalPolicy?.outputCurrency,
            draftTransactionIDs: validTransactionDraftIDsSelector(allTransactionDrafts),
            isSelfTourViewed: hasSeenTourSelector(onboarding),
            amountOwed,
            userBillingGracePeriodEnds,
            ownerBillingGracePeriodEnd,
            conciergeChat,
            optimisticTransactionID,
            optimisticChatReportID,
            isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
            delegateAccountID,
            policyTagList,
            formatPhoneNumber,
            getCurrencySymbol,
            participants,
            participantsPolicyTags,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            chatReportPreviewActions,
            existingTransactionDraft: allTransactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`],
            policyDraft: reportPolicyDraft,
            allReportNameValuePairs,
        });
    };

    const [shouldShowStartError, setShouldShowStartError] = useState(false);
    const [shouldShowPermissionsError, setShouldShowPermissionsError] = useState(false);
    const getError = (): Errors => {
        if (shouldShowStartError) {
            return {startError: translate('gps.error.failedToStart')};
        }
        if (shouldShowPermissionsError) {
            return {permissionsError: translate('gps.error.failedToGetPermissions')};
        }
        return {};
    };

    useEffect(() => {
        initMapboxToken();
        return stopMapboxToken;
    }, []);

    const gpsWaypointMarkers = useGPSWaypointMarkers({gpsDraftDetails});

    const directionCoordinates = gpsPointsToMapboxCoordinates(getTrimmedGpsTrip(gpsDraftDetails));

    return (
        <StepScreenWrapper
            headerTitle={translate('common.distance')}
            onBackButtonPress={() => Navigation.goBack()}
            testID="IOURequestStepDistanceGPS"
            shouldShowNotFoundPage={shouldShowNotFoundPage}
            shouldShowWrapper={!isCreatingNewRequest}
        >
            <View style={[styles.flex1, isInLandscapeMode && styles.flexRow, styles.w100]}>
                <View style={[styles.mapViewContainer, {minHeight: undefined}]}>
                    <GPSMapView
                        accessToken={mapboxAccessToken?.token ?? ''}
                        mapPadding={CONST.MAPBOX.PADDING}
                        pitchEnabled={false}
                        style={[styles.mapView, styles.mapEditView]}
                        styleURL={CONST.MAPBOX.STYLE_URL}
                        waypoints={gpsWaypointMarkers}
                        directionCoordinates={directionCoordinates}
                        isTrackingGPS={!!gpsDraftDetails?.isTracking}
                    />
                </View>

                <View style={[isInLandscapeMode && [styles.flex1, styles.justifyContentEnd]]}>
                    <Waypoints
                        unit={unit}
                        isInLandscapeMode={isInLandscapeMode}
                        action={action}
                        iouType={iouType}
                        transactionID={transactionID}
                        reportID={reportID}
                        backToReport={backToReport}
                    />

                    <View style={[styles.gap3, styles.ph5, isInLandscapeMode ? styles.pv3 : styles.pb5]}>
                        <DotIndicatorMessage
                            messages={getError()}
                            type="error"
                        />
                        <GPSButtons
                            navigateToNextStep={navigateToNextStep}
                            setShouldShowStartError={setShouldShowStartError}
                            setShouldShowPermissionsError={setShouldShowPermissionsError}
                            reportID={reportID}
                            unit={unit}
                            gpsPoints={getGpsPoints(gpsDraftDetails)}
                        />
                    </View>
                </View>
            </View>
        </StepScreenWrapper>
    );
}

const IOURequestStepDistanceGPSWithCurrentUserPersonalDetails = withCurrentUserPersonalDetails(IOURequestStepDistanceGPS);

const IOURequestStepDistanceGPSWithWritableReportOrNotFound = withWritableReportOrNotFound(IOURequestStepDistanceGPSWithCurrentUserPersonalDetails, true);

const IOURequestStepDistanceGPSWithFullTransactionOrNotFound = withFullTransactionOrNotFound(IOURequestStepDistanceGPSWithWritableReportOrNotFound);

export default IOURequestStepDistanceGPSWithFullTransactionOrNotFound;
