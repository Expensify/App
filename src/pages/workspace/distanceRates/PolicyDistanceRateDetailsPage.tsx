import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionViolation from '@hooks/useTransactionViolation';

import {convertAmountToDisplayString} from '@libs/CurrencyUtils';
import DateUtils from '@libs/DateUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getDeleteDistanceRatesPrompt, getTaxReclaimableAmount} from '@libs/PolicyDistanceRatesUtils';
import {formatTaxRateName, getDistanceRateCustomUnit, getTaxByID, getUKFuelRateTaxErrors} from '@libs/PolicyUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {clearPolicyDistanceRateErrorFields, deletePolicyDistanceRates, setPolicyDistanceRatesEnabled} from '@userActions/Policy/DistanceRate';
import {dismissUKFuelRateTaxError} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';
import type {Rate, RateAttributes} from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

type PolicyDistanceRateDetailsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DISTANCE_RATE_DETAILS>;

function PolicyDistanceRateDetailsPage({route}: PolicyDistanceRateDetailsPageProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const policyID = route.params.policyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${route.params.policyID}`);
    const {canWrite: canWriteDistanceRates, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.DISTANCE_RATES);
    const rateID = route.params.rateID;
    const customUnit = getDistanceRateCustomUnit(policy);
    const rate = customUnit?.rates[rateID];

    const policyReportsSelector = (reports: OnyxCollection<Report>) => {
        const reportIDs: Record<string, true> = {};
        for (const report of Object.values(reports ?? {})) {
            if (report?.policyID === policyID) {
                reportIDs[report.reportID] = true;
            }
        }
        return reportIDs;
    };

    const [policyReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: policyReportsSelector,
    });

    const transactionsSelector = (transactions: OnyxCollection<Transaction>) => {
        return Object.values(transactions ?? {}).reduce<string[]>((transactionIDs, transaction) => {
            if (
                transaction?.reportID &&
                policyReports?.[transaction.reportID] &&
                transaction?.comment?.customUnit?.customUnitRateID &&
                transaction?.comment?.customUnit?.customUnitRateID === rateID
            ) {
                transactionIDs.push(transaction?.transactionID);
            }
            return transactionIDs;
        }, []);
    };

    const [eligibleTransactionIDs] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {
        selector: transactionsSelector,
    });

    const transactionViolations = useTransactionViolation(eligibleTransactionIDs);
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);

    const currency = rate?.currency ?? CONST.CURRENCY.USD;
    const taxClaimablePercentage = rate?.attributes?.taxClaimablePercentage;
    const taxRateExternalID = rate?.attributes?.taxRateExternalID;

    const isDistanceTrackTaxEnabled = !!customUnit?.attributes?.taxEnabled;
    const isPolicyTrackTaxEnabled = !!policy?.tax?.trackingEnabled;
    const linkedTaxRate = taxRateExternalID ? getTaxByID(policy, taxRateExternalID) : undefined;
    const taxRate = linkedTaxRate ? formatTaxRateName(linkedTaxRate.name, linkedTaxRate.value) : '';
    // Rates can be disabled or deleted as long as in the remaining rates there is always at least one enabled rate and there are no pending delete action
    const canDisableOrDeleteRate = Object.values(customUnit?.rates ?? {}).some(
        (distanceRate: Rate) => distanceRate?.enabled && rateID !== distanceRate?.customUnitRateID && distanceRate?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    );
    const errorFields = rate?.errorFields;

    if (!rate) {
        return <NotFoundPage />;
    }

    const fuelRateTaxErrors = getUKFuelRateTaxErrors(policy, translate, rateID);

    const editRateName = () => {
        Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATE_NAME_EDIT.getRoute(policyID, rateID));
    };

    const editRateValue = () => {
        Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATE_EDIT.getRoute(policyID, rateID));
    };
    const editTaxReclaimableValue = () => {
        Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATE_TAX_RECLAIMABLE_ON_EDIT.getRoute(policyID, rateID));
    };
    const editTaxRateValue = () => {
        Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATE_TAX_RATE_EDIT.getRoute(policyID, rateID));
    };
    const editStartDate = () => {
        Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATE_START_DATE_EDIT.getRoute(policyID, rateID));
    };
    const editEndDate = () => {
        Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATE_END_DATE_EDIT.getRoute(policyID, rateID));
    };

    const showWarningModal = () => {
        showConfirmModal({
            title: translate('workspace.distanceRates.oopsNotSoFast'),
            prompt: translate('workspace.distanceRates.workspaceNeeds'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const toggleRate = () => {
        if (!rate?.enabled || canDisableOrDeleteRate) {
            setPolicyDistanceRatesEnabled(policyID, customUnit, [{...rate, enabled: !rate?.enabled}], getReviewWorkspaceSettingsTaskCompletion());
        } else {
            showWarningModal();
        }
    };

    const deleteRate = () => {
        deletePolicyDistanceRates(policyID, customUnit, [rateID], eligibleTransactionIDs ?? [], transactionViolations, policy, getReviewWorkspaceSettingsTaskCompletion());
        Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.goBack());
    };

    const rateValueToDisplay = convertAmountToDisplayString(rate?.rate, currency);
    const taxReclaimableAmount = getTaxReclaimableAmount(rate);
    const taxClaimableValueToDisplay = taxReclaimableAmount !== undefined ? convertAmountToDisplayString(taxReclaimableAmount, currency) : '';
    const unitToDisplay = translate(`common.${customUnit?.attributes?.unit ?? CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES}`);

    const clearErrorFields = (fieldName: keyof Rate | keyof RateAttributes) => {
        clearPolicyDistanceRateErrorFields(policyID, customUnit.customUnitID, rateID, {...errorFields, [fieldName]: null});
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.DISTANCE_RATES}
        >
            <ScreenWrapper
                testID="PolicyDistanceRateDetailsPage"
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
            >
                <HeaderWithBackButtonAndTitle title={`${rateValueToDisplay} / ${translate(`common.${customUnit?.attributes?.unit ?? CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES}`)}`} />
                <ScrollView
                    contentContainerStyle={styles.flexGrow1}
                    addBottomSafeAreaPadding
                >
                    <Text
                        style={[styles.visuallyHidden]}
                        accessibilityRole={CONST.ROLE.HEADER}
                        accessibilityLabel={translate('workspace.common.distanceRates')}
                    >
                        {translate('workspace.common.distanceRates')}
                    </Text>
                    <OfflineWithFeedback
                        errors={getLatestErrorField(rate ?? {}, 'enabled')}
                        pendingAction={rate?.pendingFields?.enabled}
                        errorRowStyles={styles.mh5}
                        onClose={() => clearErrorFields('enabled')}
                    >
                        <View style={[styles.flexRow, styles.justifyContentBetween, styles.p5]}>
                            <Text
                                accessible={false}
                                aria-hidden
                            >
                                {translate('workspace.distanceRates.enableRate')}
                            </Text>
                            <Switch
                                isOn={rate?.enabled ?? false}
                                onToggle={toggleRate}
                                accessibilityLabel={translate('workspace.distanceRates.enableRate')}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.RATE_DETAILS_ENABLE_SWITCH}
                                disabled={!canWriteDistanceRates}
                                disabledAction={withReadOnlyFallback()}
                                showLockIcon={!canWriteDistanceRates || !canDisableOrDeleteRate}
                            />
                        </View>
                    </OfflineWithFeedback>
                    <OfflineWithFeedback
                        errors={getLatestErrorField(rate ?? {}, 'name')}
                        pendingAction={rate?.pendingFields?.name}
                        errorRowStyles={styles.mh5}
                        onClose={() => clearErrorFields('name')}
                    >
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.RATE_DETAILS_NAME}
                            name={translate('common.name')}
                            onPress={canWriteDistanceRates ? editRateName : undefined}
                            linkRoute={ROUTES.WORKSPACE_DISTANCE_RATE_NAME_EDIT.getRoute(policyID, rateID)}
                            value={DistanceRequestUtils.getRateDisplayName(rate)}
                        />
                    </OfflineWithFeedback>
                    <OfflineWithFeedback
                        errors={getLatestErrorField(rate ?? {}, 'rate')}
                        pendingAction={rate?.pendingFields?.rate ?? rate?.pendingFields?.currency}
                        errorRowStyles={styles.mh5}
                        onClose={() => clearErrorFields('rate')}
                    >
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.RATE_DETAILS_RATE}
                            name={translate('workspace.distanceRates.rate')}
                            onPress={canWriteDistanceRates ? editRateValue : undefined}
                            linkRoute={ROUTES.WORKSPACE_DISTANCE_RATE_EDIT.getRoute(policyID, rateID)}
                            value={`${rateValueToDisplay} / ${unitToDisplay}`}
                        />
                    </OfflineWithFeedback>
                    <OfflineWithFeedback
                        errors={getLatestErrorField(rate ?? {}, 'startDate')}
                        pendingAction={rate?.pendingFields?.startDate}
                        errorRowStyles={styles.mh5}
                        onClose={() => clearErrorFields('startDate')}
                    >
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.RATE_DETAILS_START_DATE}
                            name={translate('workspace.distanceRates.startDate')}
                            onPress={canWriteDistanceRates ? editStartDate : undefined}
                            linkRoute={ROUTES.WORKSPACE_DISTANCE_RATE_START_DATE_EDIT.getRoute(policyID, rateID)}
                            value={rate.startDate ? DateUtils.formatToReadableString(rate.startDate, dateFnsLocale) : ''}
                        />
                    </OfflineWithFeedback>
                    <OfflineWithFeedback
                        errors={getLatestErrorField(rate ?? {}, 'endDate')}
                        pendingAction={rate?.pendingFields?.endDate}
                        errorRowStyles={styles.mh5}
                        onClose={() => clearErrorFields('endDate')}
                    >
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.RATE_DETAILS_END_DATE}
                            name={translate('workspace.distanceRates.endDate')}
                            onPress={canWriteDistanceRates ? editEndDate : undefined}
                            linkRoute={ROUTES.WORKSPACE_DISTANCE_RATE_END_DATE_EDIT.getRoute(policyID, rateID)}
                            value={rate.endDate ? DateUtils.formatToReadableString(rate.endDate, dateFnsLocale) : ''}
                        />
                    </OfflineWithFeedback>
                    {isDistanceTrackTaxEnabled && isPolicyTrackTaxEnabled && (
                        <>
                            <OfflineWithFeedback
                                errors={getLatestErrorField(rate, 'taxRateExternalID')}
                                pendingAction={rate?.pendingFields?.taxRateExternalID}
                                errorRowStyles={styles.mh5}
                                onClose={() => clearErrorFields('taxRateExternalID')}
                            >
                                <View style={styles.w100}>
                                    <MenuItemField
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.RATE_DETAILS_TAX_RATE}
                                        name={translate('workspace.taxes.taxRate')}
                                        onPress={canWriteDistanceRates ? editTaxRateValue : undefined}
                                        linkRoute={ROUTES.WORKSPACE_DISTANCE_RATE_TAX_RATE_EDIT.getRoute(policyID, rateID)}
                                        value={taxRate}
                                    />
                                </View>
                            </OfflineWithFeedback>
                            <OfflineWithFeedback
                                errors={fuelRateTaxErrors}
                                errorRowStyles={styles.mh5}
                                pendingAction={customUnit?.pendingFields?.isUKFuelRateTaxErrorDismissed}
                                onClose={canWriteDistanceRates && customUnit ? () => dismissUKFuelRateTaxError(policyID, customUnit) : undefined}
                            />
                        </>
                    )}
                    {/* Expenses use the percentage even without a valid tax rate. The tax rate check lets admins add an amount to a rate that has none. */}
                    {isDistanceTrackTaxEnabled && isPolicyTrackTaxEnabled && (!!taxRate || !!taxClaimablePercentage) && (
                        <OfflineWithFeedback
                            errors={getLatestErrorField(rate, 'taxClaimablePercentage')}
                            pendingAction={rate?.pendingFields?.taxClaimablePercentage}
                            errorRowStyles={styles.mh5}
                            onClose={() => clearErrorFields('taxClaimablePercentage')}
                        >
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.RATE_DETAILS_TAX_RECLAIMABLE}
                                name={translate('workspace.taxes.taxReclaimableOn')}
                                onPress={canWriteDistanceRates ? editTaxReclaimableValue : undefined}
                                linkRoute={ROUTES.WORKSPACE_DISTANCE_RATE_TAX_RECLAIMABLE_ON_EDIT.getRoute(policyID, rateID)}
                                value={taxClaimableValueToDisplay}
                            />
                        </OfflineWithFeedback>
                    )}
                    {canWriteDistanceRates && (
                        <MenuItemAction
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.RATE_DETAILS_DELETE}
                            icon={icons.Trashcan}
                            title={translate('common.delete')}
                            onPress={async () => {
                                if (!canDisableOrDeleteRate) {
                                    showWarningModal();
                                    return;
                                }
                                const {action} = await showConfirmModal({
                                    title: translate('workspace.distanceRates.deleteDistanceRate'),
                                    prompt: getDeleteDistanceRatesPrompt(translate, policy, customUnit, [rateID]),
                                    confirmText: translate('common.delete'),
                                    cancelText: translate('common.cancel'),
                                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                                });
                                if (action === ModalActions.CONFIRM) {
                                    deleteRate();
                                }
                            }}
                        />
                    )}
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default PolicyDistanceRateDetailsPage;
