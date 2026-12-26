import ActivityIndicator from '@components/ActivityIndicator';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ReportActionsSkeletonView from '@components/ReportActionsSkeletonView';
import ReportHeaderSkeletonView from '@components/ReportHeaderSkeletonView';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useContentHeaderHeight from '@hooks/useContentHeaderHeight';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDuplicateReportsStatus from '@hooks/useDuplicateReportsStatus';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePressLoading from '@hooks/usePressLoading';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionViolations from '@hooks/useTransactionViolations';

import {clearDeleteTransactionNavigateBackUrl, openReport} from '@libs/actions/Report';
import {dismissDuplicateTransactionViolation, getDuplicateTransactionDetails} from '@libs/actions/Transaction';
import {CAROUSEL_SOURCE, getActiveTransactionIDs, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {TransactionDuplicateNavigatorParamList} from '@libs/Navigation/types';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {getLinkedTransactionID} from '@libs/ReportActionsUtils';
import {isReportOwner} from '@libs/ReportUtils';
import {doesDeleteNavigateBackUrlIncludeSpecificDuplicatesReview, getParentReportActionDeletionStatus, hasLoadedReportActions, isThreadReportDeleted} from '@libs/TransactionNavigationUtils';
import {getReviewNavigationRoute} from '@libs/TransactionPreviewUtils';
import type {TransactionThreadNavigationDescriptor} from '@libs/TransactionThreadNavigationUtils';
import {isFromCreditCardImport} from '@libs/TransactionUtils';
import {hasMultipleCardImports, wouldDeleteCardExpense} from '@libs/TransactionUtils/duplicates';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';

import {useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import DuplicateTransactionsList from './DuplicateTransactionsList';

function DynamicReviewPage() {
    const route = useRoute<PlatformStackRouteProp<TransactionDuplicateNavigatorParamList, typeof SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REVIEW>>();
    const navigation = useNavigation();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW.path);

    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {contentHeaderHeightStyle} = useContentHeaderHeight();
    const currentPersonalDetails = useCurrentUserPersonalDetails();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {isBetaEnabled} = usePermissions();
    const {isOffline} = useNetwork();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${route.params.reportID}`);
    const [hasReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${route.params.reportID}`, {selector: Boolean});
    const [parentReportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${report?.parentReportID}`);
    const [deleteTransactionNavigateBackUrl] = useOnyx(ONYXKEYS.RAM_ONLY_PENDING_TRANSACTION_DELETE_URL);
    const [reportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${route.params.reportID}`);
    const [expenseReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [allTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});

    // The whole carousel this screen is about to displace, so the restore effect below can hand it back exactly as
    // it was. The owner has to be the screen the carousel came from (Search, or a report's list): re-seeding the
    // previous screen's list under duplicate review's own source would leave that screen unable to refresh or
    // release its own carousel. The snapshot hash and descriptors have to come back too, or a snapshot-backed
    // carousel loses the data its siblings are resolved from.
    const displacedCarouselRef = useRef<{
        ids: string[];
        source: string | undefined;
        snapshotHash: number | undefined;
        descriptors: Record<string, TransactionThreadNavigationDescriptor> | undefined;
    } | null>(null);

    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const reportAction = useParentReportAction(report);
    const transactionID = getLinkedTransactionID(reportAction);
    const transactionViolations = useTransactionViolations(transactionID);
    const duplicateTransactionIDs = transactionViolations?.find((violation) => violation.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION)?.data?.duplicates ?? [];
    const transactionIDs = transactionID ? [transactionID, ...duplicateTransactionIDs] : duplicateTransactionIDs;

    const transactions: Transaction[] = [];
    for (const id of transactionIDs) {
        const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`];
        if (transaction) {
            transactions.push(transaction);
        }
    }
    transactions.sort((a, b) => new Date(a?.created ?? '').getTime() - new Date(b?.created ?? '').getTime());
    const isCurrentUserReportOwner = isReportOwner(expenseReport, currentPersonalDetails.accountID);
    const hasMultipleOwnerCardExpenses = isCurrentUserReportOwner && hasMultipleCardImports(transactions);
    // Auth rejects the owner's merge when it deletes a card expense, so the card expense is the only one the owner can keep
    const keepableCardTransactionID =
        isCurrentUserReportOwner && !hasMultipleOwnerCardExpenses ? transactions.find((transaction) => isFromCreditCardImport(transaction))?.transactionID : undefined;
    const [selectedTransactionID, setSelectedTransactionID] = useState<string | undefined>();
    const defaultSelectedTransactionID = keepableCardTransactionID ?? transactionID ?? transactions.at(0)?.transactionID;
    const effectiveSelectedTransactionID = transactions.some((transaction) => transaction.transactionID === selectedTransactionID) ? selectedTransactionID : defaultSelectedTransactionID;
    const selectedTransaction = transactions.find((transaction) => transaction.transactionID === effectiveSelectedTransactionID);
    const [selectedTransactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selectedTransaction?.reportID}`);
    const [selectedTransactionPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${selectedTransactionReport?.policyID}`);
    const [selectedTransactionPolicyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${selectedTransactionReport?.policyID}`);
    const [selectedTransactionPolicyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${selectedTransactionReport?.policyID}`);
    const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);

    const {hasSettledOrApprovedReport: hasSettledOrApprovedTransaction, hasUnloadedReport} = useDuplicateReportsStatus(transactions);
    // A duplicate that isn't loaded yet, or whose report isn't, may be approved or paid, and merging it fails server-side.
    const hasUnloadedTransaction = transactions.length < transactionIDs.length;
    const canKeepSelectedIfLoaded = !hasSettledOrApprovedTransaction && !hasUnloadedReport && !hasUnloadedTransaction;
    // Only checked once Keep selected would otherwise show, so the card message never stacks on the paid or unavailable one
    const isCardMergeBlocked = canKeepSelectedIfLoaded && hasMultipleOwnerCardExpenses;
    const canKeepSelected = canKeepSelectedIfLoaded && !isCardMergeBlocked;
    // With a single card expense the owner can still keep it, so Keep selected stays and only the cash rows are blocked
    const isCardRemovalBlocked = canKeepSelected && isCurrentUserReportOwner && wouldDeleteCardExpense(effectiveSelectedTransactionID, transactions);
    const [isLoadingDuplicateDetails] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_DUPLICATE_TRANSACTION_DETAILS}${transactionID}`);
    // Undefined means the fetch hasn't started yet, so a partial list isn't rendered for the first frame.
    const isLoadingDuplicates = !isOffline && (hasUnloadedTransaction || hasUnloadedReport) && isLoadingDuplicateDetails !== false;
    const shouldShowUnavailableMessage = !hasSettledOrApprovedTransaction && !canKeepSelectedIfLoaded;
    useAccessibilityAnnouncement(translate('iou.someDuplicatesAreUnavailable'), shouldShowUnavailableMessage && !isLoadingDuplicates, {
        shouldAnnounceOnNative: true,
        shouldAnnounceOnWeb: true,
        politeness: 'polite',
    });
    useAccessibilityAnnouncement(translate('iou.cardDuplicatesCannotBeMerged'), isCardMergeBlocked, {
        shouldAnnounceOnNative: true,
        shouldAnnounceOnWeb: true,
        politeness: 'polite',
    });
    useAccessibilityAnnouncement(translate('iou.keepCardDuplicate'), isCardRemovalBlocked, {
        shouldAnnounceOnNative: true,
        shouldAnnounceOnWeb: true,
        politeness: 'polite',
    });
    const hasLoadedThreadReportActions = hasLoadedReportActions(reportLoadingState, isOffline);
    const isThreadReportDeletedForReview = isThreadReportDeleted(report, reportLoadingState, isOffline);
    // When an admin opens the review without having opened the expense, only a thread stub (reportID, no parentReportID) is in Onyx.
    // Treat the missing parent as deleted only once the thread's own actions have loaded; until then wait for the fetch instead of showing not-found.
    const isThreadStub = !!report?.reportID && !report?.parentReportID;
    const {hasLoadedParentReportActions, wasParentActionDeleted} = getParentReportActionDeletionStatus({
        parentReportID: report?.parentReportID,
        parentReportActionID: report?.parentReportActionID,
        parentReportAction: reportAction,
        parentReportLoadingState,
        isOffline,
        shouldRequireParentReportActionID: false,
        shouldTreatMissingParentReportAsDeleted: !isThreadStub || hasLoadedThreadReportActions,
    });
    const wasTransactionDeleted = isThreadReportDeletedForReview || wasParentActionDeleted;
    const isLoadingPage =
        (!report?.reportID && !hasLoadedThreadReportActions && !isThreadReportDeletedForReview) ||
        (!reportAction?.reportActionID && !hasLoadedParentReportActions && !wasParentActionDeleted && !isThreadReportDeletedForReview);
    const isDeleteNavigateBackToThisReview = doesDeleteNavigateBackUrlIncludeSpecificDuplicatesReview(deleteTransactionNavigateBackUrl, route.params.reportID);
    const isNavigatingBackToDeletedReview = !!deleteTransactionNavigateBackUrl && !(isDeleteNavigateBackToThisReview && wasTransactionDeleted);

    const shouldShowNotFound = !isNavigatingBackToDeletedReview && (wasTransactionDeleted || (!isLoadingPage && !transactionID));

    useEffect(() => {
        if (!route.params.reportID || (report?.reportID && report?.parentReportID)) {
            return;
        }
        openReport({
            reportID: route.params.reportID,
            introSelected,
            conciergeChat,
            hasReportActions,
            currentUserAccountID: currentPersonalDetails.accountID,
            isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
            hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
        });
    }, [
        report?.reportID,
        report?.parentReportID,
        route.params.reportID,
        introSelected,
        conciergeChat,
        hasReportActions,
        currentPersonalDetails.accountID,
        guidedSetupAndTourStatus?.isSelfTourViewed,
        guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
    ]);

    // Runs again on reconnect, because an offline fetch never sets the loading flag and the page would wait on it.
    useEffect(() => {
        if (!transactionID || isOffline) {
            return;
        }
        getDuplicateTransactionDetails(transactionID);
    }, [transactionID, isOffline]);

    useEffect(() => {
        if (!isDeleteNavigateBackToThisReview || !wasTransactionDeleted) {
            return;
        }
        clearDeleteTransactionNavigateBackUrl();
    }, [isDeleteNavigateBackToThisReview, wasTransactionDeleted]);

    useFocusEffect(
        useCallback(() => {
            return () => {
                if (!deleteTransactionNavigateBackUrl) {
                    return;
                }
                clearDeleteTransactionNavigateBackUrl();
            };
        }, [deleteTransactionNavigateBackUrl]),
    );

    useFocusEffect(
        useCallback(() => {
            const displaced = displacedCarouselRef.current;
            if (!displaced) {
                return;
            }
            setActiveTransactionIDs(displaced.ids, {source: displaced.source, snapshotHash: displaced.snapshotHash, descriptors: displaced.descriptors});
        }, []),
    );

    const onPreviewPressed = async (reportID: string, pressedTransactionID: string | undefined) => {
        // Capture the carousel we are about to displace before overwriting it, on the first press only, so the
        // restore effect re-seeds what was active when this screen mounted. setActiveTransactionIDs updates the
        // module mirror synchronously, so reading it afterwards would only ever return our own write back.
        if (!displacedCarouselRef.current) {
            const active = getActiveTransactionIDs();
            if (active.ids) {
                displacedCarouselRef.current = {
                    ids: active.ids,
                    source: active.source ?? undefined,
                    snapshotHash: active.snapshotHash ?? undefined,
                    descriptors: active.descriptors ?? undefined,
                };
            } else {
                // The mirror wins as this tab's own carousel, but it's empty here, so take another web tab's stored carousel with its hash and descriptors.
                const [storedTransactionIDs, storedSnapshotHash, storedSiblingDescriptors] = await Onyx.multiGet([
                    ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS,
                    ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH,
                    ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS,
                ]);
                displacedCarouselRef.current = {
                    ids: storedTransactionIDs ?? [],
                    source: undefined,
                    snapshotHash: storedSnapshotHash,
                    descriptors: storedSiblingDescriptors,
                };
            }
        }

        const siblingTransactionIDsList = transactions.map((transaction) => transaction.transactionID);
        await setActiveTransactionIDs(siblingTransactionIDsList, {source: CAROUSEL_SOURCE.duplicateReview(transactionID)});
        Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID, backTo: Navigation.getActiveRoute(), anchorTransactionID: pressedTransactionID}));
    };

    const currentTransactionViolations = transactionIDs.map((id) => ({
        transactionID: id,
        violations: allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] ?? [],
    }));

    // Only the first choice counts, because keeping all removes the duplicates that keeping the selected one would review.
    // Each button is disabled while the other one works, and the ref covers a press that arrives before that has rendered.
    const {isLoading: isKeepingAll, startWithLoading: startKeepingAll} = usePressLoading();
    const {isLoading: isKeepingSelected, startWithLoading: startKeepingSelected} = usePressLoading();
    const hasChosenRef = useRef(false);
    const chooseOnce = async (startKeeping: StartWithLoading, keep: () => void | Promise<void>) => {
        if (hasChosenRef.current) {
            return;
        }
        hasChosenRef.current = true;
        await startKeeping(keep);
        hasChosenRef.current = false;
    };

    const keepAll = async () => {
        const rules = await Onyx.get(ONYXKEYS.COLLECTION.RULE);
        dismissDuplicateTransactionViolation({
            transactionIDs,
            dismissedPersonalDetails: currentPersonalDetails,
            expenseReport,
            policy,
            isASAPSubmitBetaEnabled,
            allTransactions,
            rules,
            currentTransactionViolations,
            isTrackIntentUser,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        });
        // On a busy device the user can go back before this runs, and going back again would close the screen under the review
        if (!navigation.isFocused()) {
            return;
        }
        Navigation.goBack();
    };

    const keepSelected = () => {
        if (!selectedTransaction || !selectedTransactionReport) {
            return;
        }
        // On a busy device the user can go back before this runs, and the next step would open over the screen they went back to
        if (!navigation.isFocused()) {
            return;
        }

        Navigation.navigate(
            getReviewNavigationRoute(
                Navigation.getActiveRoute(),
                route.params.reportID,
                selectedTransaction,
                transactions.filter((transaction) => transaction.transactionID !== selectedTransaction.transactionID),
                selectedTransactionPolicy,
                selectedTransactionPolicyCategories,
                selectedTransactionPolicyTags ?? {},
                selectedTransactionReport,
            ),
        );
    };

    if (isLoadingPage) {
        return (
            <ScreenWrapper testID="DynamicReviewPage">
                <View style={[styles.flex1]}>
                    <View style={[styles.appContentHeader, contentHeaderHeightStyle, styles.borderBottom]}>
                        <ReportHeaderSkeletonView onBackButtonPress={() => {}} />
                    </View>
                    <ReportActionsSkeletonView />
                </View>
            </ScreenWrapper>
        );
    }

    if (!shouldShowNotFound && transactionID && duplicateTransactionIDs.length === 0) {
        return (
            <ScreenWrapper testID="DynamicReviewPage">
                <HeaderWithBackButtonAndTitle
                    title={translate('iou.reviewDuplicates')}
                    onBackButtonPress={() => Navigation.goBack(backPath, {compareParams: false})}
                />
                <ConfirmationPageDefault
                    heading={translate('iou.noDuplicatesTitle')}
                    description={translate('iou.noDuplicatesDescription')}
                    buttonText={translate('common.buttonConfirm')}
                    buttonSentryLabel={CONST.SENTRY_LABEL.TRANSACTION_DUPLICATE.NO_DUPLICATES_CONFIRM}
                    onButtonPress={() => Navigation.goBack(backPath, {compareParams: false})}
                />
            </ScreenWrapper>
        );
    }

    if (!shouldShowNotFound && isLoadingDuplicates) {
        return (
            <ScreenWrapper testID="DynamicReviewPage">
                <HeaderWithBackButtonAndTitle
                    title={translate('iou.reviewDuplicates')}
                    onBackButtonPress={() => Navigation.goBack(backPath, {compareParams: false})}
                />
                <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                    <ActivityIndicator size="large" />
                </View>
            </ScreenWrapper>
        );
    }

    return (
        <ScreenWrapper
            testID="DynamicReviewPage"
            shouldEnableMaxHeight
            includeSafeAreaPaddingBottom
        >
            <FullPageNotFoundView shouldShow={shouldShowNotFound}>
                <HeaderWithBackButtonAndTitle
                    title={translate('iou.reviewDuplicates')}
                    onBackButtonPress={() => Navigation.goBack(backPath, {compareParams: false})}
                />
                <View style={styles.flex1}>
                    <ScrollView
                        style={styles.flex1}
                        contentContainerStyle={[styles.flexGrow1, styles.ph5, styles.pb5]}
                    >
                        {!!hasSettledOrApprovedTransaction && <Text style={[styles.textNormal, styles.colorMuted, styles.mb5]}>{translate('iou.someDuplicatesArePaid')}</Text>}
                        {shouldShowUnavailableMessage && <Text style={[styles.textNormal, styles.colorMuted, styles.mb5]}>{translate('iou.someDuplicatesAreUnavailable')}</Text>}
                        {isCardMergeBlocked && <Text style={[styles.textNormal, styles.colorMuted, styles.mb5]}>{translate('iou.cardDuplicatesCannotBeMerged')}</Text>}
                        {isCardRemovalBlocked && <Text style={[styles.textNormal, styles.colorMuted, styles.mb5]}>{translate('iou.keepCardDuplicate')}</Text>}
                        <DuplicateTransactionsList
                            transactions={transactions}
                            selectedTransactionID={effectiveSelectedTransactionID}
                            shouldShowSelection={canKeepSelected}
                            onSelectTransaction={setSelectedTransactionID}
                            onPreviewPressed={onPreviewPressed}
                        />
                    </ScrollView>
                    <FixedFooter style={[styles.mtAuto, styles.gap3]}>
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.TRANSACTION_DUPLICATE.KEEP_ALL_BUTTON}
                            variant={hasSettledOrApprovedTransaction || isCardMergeBlocked ? CONST.BUTTON_VARIANT.SUCCESS : undefined}
                            size={CONST.BUTTON_SIZE.LARGE}
                            onPress={() => chooseOnce(startKeepingAll, keepAll)}
                            isLoading={isKeepingAll}
                            isDisabled={isKeepingSelected}
                        >
                            <Button.Text>{translate('iou.keepAll')}</Button.Text>
                        </Button>
                        {canKeepSelected && (
                            <Button
                                sentryLabel={CONST.SENTRY_LABEL.TRANSACTION_DUPLICATE.KEEP_SELECTED_BUTTON}
                                variant={CONST.BUTTON_VARIANT.SUCCESS}
                                size={CONST.BUTTON_SIZE.LARGE}
                                onPress={() => chooseOnce(startKeepingSelected, keepSelected)}
                                isLoading={isKeepingSelected}
                                isDisabled={isKeepingAll || !selectedTransaction || !selectedTransactionReport || isCardRemovalBlocked}
                            >
                                <Button.Text>{translate('iou.keepSelected')}</Button.Text>
                            </Button>
                        )}
                    </FixedFooter>
                </View>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default DynamicReviewPage;
