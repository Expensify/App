import ActivityIndicator from '@components/ActivityIndicator';
import BlockingView from '@components/BlockingViews/BlockingView';
import type {FormOnyxValues} from '@components/Form/types';
import Icon from '@components/Icon';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicyForTransaction from '@hooks/usePolicyForTransaction';
import useShowNotFoundPageInIOUStep from '@hooks/useShowNotFoundPageInIOUStep';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateMoneyRequestVendor} from '@libs/actions/IOU/UpdateMoneyRequest';
import {createPolicyVendor, isOptimisticVendorID, openPolicyVendorsPage} from '@libs/actions/Policy/Vendor';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {withClearRow} from '@libs/ListUtils';
import Navigation from '@libs/Navigation/Navigation';
import {canCreatePolicyVendor, findVendorByName, getVendorEmptyState, hasVendorFeature, sortVendors} from '@libs/PolicyUtils';
import {isSelfDM} from '@libs/ReportUtils';
import moveInitialSelectionToTop, {shouldMoveInitialSelectionToTop} from '@libs/SelectionListOrderUtils';
import {isExpenseUnreported, isPerDiemRequest} from '@libs/TransactionUtils';

import {getQuickbooksOnlineIntegrationName} from '@pages/workspace/accounting/utils';
import VendorForm from '@pages/workspace/vendors/VendorForm';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type {WithFullTransactionOrNotFoundProps} from './withFullTransactionOrNotFound';
import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

const CREATE_VENDOR_ROW_KEY = 'create-vendor-from-search';

type VendorListItem = ListItem & {
    value: string;
    isCreateVendorRow?: boolean;
};

type IOURequestStepVendorProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.STEP_VENDOR> & WithFullTransactionOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.STEP_VENDOR>;

function IOURequestStepVendor({
    report,
    route: {
        params: {action, iouType, transactionID, reportActionID},
    },
    transaction,
}: IOURequestStepVendorProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, localeCompare} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Plus']);
    const [searchValue, setSearchValue] = useState('');
    const [isAddingVendor, setIsAddingVendor] = useState(false);

    const [draftVendor, setDraftVendor] = useState<VendorListItem>();

    const {policy} = usePolicyForTransaction({
        transaction,
        reportPolicyID: report?.policyID,
        action,
        iouType,
        isPerDiemRequest: isPerDiemRequest(transaction),
    });
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const [transactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(transactionID)}`);
    const [policyVendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policy?.id}`);
    const delegateAccountID = useDelegateAccountID();

    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);
    const isFeatureAvailable = hasVendorFeature(policy, isVendorMatchingBetaEnabled);
    const canCreateVendor = canCreatePolicyVendor(policy, currentUserPersonalDetails.email);
    const integrationName = getQuickbooksOnlineIntegrationName(policy, translate);

    // Stale sessions may never have received the policyVendors_ collection, so fetch it if missing.
    const fetchVendorsIfMissing = () => {
        if (!isFeatureAvailable || !policy?.id || policyVendors !== undefined) {
            return;
        }
        openPolicyVendorsPage(policy.id);
    };

    const {isOffline} = useNetwork({onReconnect: fetchVendorsIfMissing});

    useEffect(() => {
        fetchVendorsIfMissing();
        // Re-run when the policy loads or the collection is cleared, so a missing fetch retries.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isFeatureAvailable, policy?.id, policyVendors]);
    const emptyState = getVendorEmptyState(policy, translate);

    // Vendor is scoped to non-reimbursable workspace expenses; block deep-link / stale-open access for reimbursable, invoice, or self-DM tracked expenses.
    const isReimbursable = !!transaction?.reimbursable;
    const isInvoice = iouType === CONST.IOU.TYPE.INVOICE;
    const isTrackExpense = iouType === CONST.IOU.TYPE.TRACK || isExpenseUnreported(transaction) || isSelfDM(parentReport) || isSelfDM(report);
    const shouldShowNotFoundPage = useShowNotFoundPageInIOUStep(action, iouType, reportActionID, report, transaction) || !isFeatureAvailable || isReimbursable || isInvoice || isTrackExpense;

    const currentVendorID = transaction?.comment?.vendor?.externalID;
    const currentVendor = currentVendorID ? policyVendors?.[currentVendorID] : undefined;
    const isCurrentVendorDisabled = !!currentVendorID && policyVendors !== undefined && !currentVendor?.enabled;

    const isLoading = !isOffline && policyVendors === undefined;

    // Exclude unresolved optimistic vendors from other expenses so they never submit a placeholder vendorID.
    const enabledVendors = Object.values(policyVendors ?? {}).filter((vendor) => vendor.enabled && (!isOptimisticVendorID(vendor.externalID) || vendor.externalID === currentVendorID));
    const sortedEnabledVendors = sortVendors(enabledVendors, localeCompare);

    const trimmedSearchText = searchValue.trim();
    const trimmedSearch = trimmedSearchText.toLowerCase();
    const selectedVendorID = draftVendor ? draftVendor.value : currentVendorID;

    // Build the full enabled-vendor list first so the pin is decided on the whole list, not the filtered subset.
    const enabledRows: VendorListItem[] = sortedEnabledVendors.map((vendor) => ({
        value: vendor.externalID,
        text: vendor.name,
        keyForList: vendor.externalID,
        isSelected: vendor.externalID === selectedVendorID,
        searchText: vendor.name,
    }));

    // Pin the currently saved vendor to the top of the full list, then filter, so it stays first both in the full list and
    // in search results (filtering a pre-ordered list keeps the pinned row on top). Reading currentVendorID live pins the
    // saved vendor as soon as it loads (deep-link / fresh session); tapping a row only stages a draft, so it never reorders
    // the list. No-ops for short lists.
    const orderedEnabledRows = moveInitialSelectionToTop(enabledRows, currentVendorID ? [currentVendorID] : []);
    // Only treat the selection as pinned when the list is long enough to pin. On a short list nothing is reordered, so a
    // selection that merely sorts first alphabetically must keep the "None" row above it, not below.
    const isSelectionPinnedToTop = shouldMoveInitialSelectionToTop(enabledRows.length) && !!currentVendorID && orderedEnabledRows.at(0)?.value === currentVendorID;
    const filteredEnabledRows = trimmedSearch ? orderedEnabledRows.filter((row) => (row.text ?? '').toLowerCase().includes(trimmedSearch)) : orderedEnabledRows;

    const disabledCurrentVendorRow: VendorListItem | undefined =
        !trimmedSearch && isCurrentVendorDisabled
            ? {
                  value: currentVendorID,
                  text: currentVendor?.name ?? transaction?.comment?.vendor?.name ?? '',
                  keyForList: currentVendorID,
                  isSelected: selectedVendorID === currentVendorID,
                  searchText: currentVendor?.name ?? transaction?.comment?.vendor?.name ?? '',
                  alternateText: translate('common.disabled'),
              }
            : undefined;

    const noneRow: VendorListItem = {
        value: '',
        text: translate('common.none'),
        keyForList: 'clear-vendor',
        isSelected: draftVendor?.keyForList === 'clear-vendor',
        searchText: '',
    };
    const shouldShowNoneRow = !!currentVendorID && !trimmedSearch;

    const exactMatchVendor = trimmedSearch ? findVendorByName(policyVendors, searchValue) : undefined;
    const isExactMatchDisabled = !!exactMatchVendor && !exactMatchVendor.enabled;
    const shouldShowCreateRow = canCreateVendor && !!trimmedSearchText && !exactMatchVendor && filteredEnabledRows.length === 0;

    const createVendorRow: VendorListItem | undefined = shouldShowCreateRow
        ? {
              value: trimmedSearchText,
              text: translate('workspace.vendors.createVendorFromSearch', trimmedSearchText),
              keyForList: CREATE_VENDOR_ROW_KEY,
              isSelected: false,
              shouldHideSelectionButton: true,
              isCreateVendorRow: true,
              leftElement: (
                  <View style={[styles.mr3, styles.justifyContentCenter]}>
                      <Icon
                          src={expensifyIcons.Plus}
                          fill={theme.icon}
                      />
                  </View>
              ),
          }
        : undefined;

    // Keep the disabled current vendor (when present) just above the enabled rows, then place the "None" clear row directly below the pinned selection (or at the top when nothing is pinned). None/disabled rows are hidden during search.
    const rowsWithDisabledVendor = disabledCurrentVendorRow ? [disabledCurrentVendorRow, ...filteredEnabledRows] : filteredEnabledRows;
    const baseRows: VendorListItem[] = shouldShowNoneRow ? withClearRow(rowsWithDisabledVendor, noneRow, isSelectionPinnedToTop) : rowsWithDisabledVendor;
    const data: VendorListItem[] = createVendorRow ? [...baseRows, createVendorRow] : baseRows;

    const navigateBack = () => {
        Navigation.goBack();
    };

    const createAndApplyVendor = (vendorName: string) => {
        const trimmedName = vendorName.trim();
        if (!policy?.id || !trimmedName) {
            return;
        }
        createPolicyVendor({
            policyID: policy.id,
            vendorName: trimmedName,
            failureMessage: translate('workspace.vendors.createFailureMessage', trimmedName, integrationName),
            transactionID,
            isDraft: action === CONST.IOU.ACTION.CREATE,
            transaction,
            transactionThreadReport: report,
            parentReport,
            policy,
            delegateAccountID,
            transactionViolations,
        });
        navigateBack();
    };

    const selectVendor = (item: VendorListItem) => {
        if (item.value !== currentVendorID) {
            updateMoneyRequestVendor({
                transactionID,
                vendorID: item.value,
                // The injected "None" row clears the vendor: its value is '' but its text is the localized "None" label.
                // Only forward a display name for a real vendor so a clear request never persists a bogus name.
                vendorName: item.value ? (item.text ?? '') : '',
                transaction,
                transactionThreadReport: report,
                parentReport,
                policy,
                delegateAccountID,
                transactionViolations,
                currentUserAccountID: currentUserPersonalDetails.accountID,
            });
        }
        navigateBack();
    };

    const selectOrCreateVendor = (item: VendorListItem) => {
        if (item.isCreateVendorRow) {
            createAndApplyVendor(item.value);
            return;
        }
        setDraftVendor(item);
    };

    const createVendorFromForm = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => {
        createAndApplyVendor(values.vendorName);
    };

    const confirmButtonOptions = {
        showButton: true,
        text: translate('common.save'),
        onConfirm: () => {
            if (!draftVendor) {
                return;
            }
            selectVendor(draftVendor);
        },
        isDisabled: !draftVendor || draftVendor.value === currentVendorID,
    };

    let headerMessage = '';
    if (canCreateVendor && isExactMatchDisabled && exactMatchVendor) {
        headerMessage = translate('workspace.vendors.disabledVendorSearchMessage', exactMatchVendor.name);
    } else if (shouldShowCreateRow || (searchValue && data.length === 0)) {
        headerMessage = translate('common.noResultsFound');
    }

    const listEmptyContent =
        enabledVendors.length === 0 && !disabledCurrentVendorRow && !canCreateVendor ? (
            <BlockingView
                icon={illustrations.Telescope}
                iconWidth={variables.emptyListIconWidth}
                iconHeight={variables.emptyListIconHeight}
                title={emptyState.title}
                subtitle={emptyState.subtitle}
                containerStyle={styles.pb10}
            />
        ) : null;

    const createVendorMenuItems =
        canCreateVendor && !isAddingVendor
            ? [
                  {
                      icon: expensifyIcons.Plus,
                      text: translate('workspace.vendors.addVendor'),
                      sentryLabel: CONST.SENTRY_LABEL.IOU_REQUEST_STEP.VENDOR_ADD_VENDOR,
                      onSelected: () => setIsAddingVendor(true),
                  },
              ]
            : undefined;

    return (
        <StepScreenWrapper
            headerTitle={isAddingVendor ? translate('workspace.vendors.addVendor') : translate('common.vendor')}
            onBackButtonPress={isAddingVendor ? () => setIsAddingVendor(false) : navigateBack}
            shouldShowWrapper
            shouldShowNotFoundPage={shouldShowNotFoundPage}
            testID={isAddingVendor ? 'IOURequestStepVendorCreate' : 'IOURequestStepVendor'}
            includeSafeAreaPaddingBottom
            threeDotsMenuItems={createVendorMenuItems}
            shouldMinimizeMenuButton
        >
            {({didScreenTransitionEnd}) => {
                if (isAddingVendor && canCreateVendor) {
                    return (
                        <VendorForm
                            policyVendors={policyVendors}
                            integrationName={integrationName}
                            onSubmit={createVendorFromForm}
                            addBottomSafeAreaPadding={false}
                        />
                    );
                }

                // Defer mounting the SelectionList (and its policy-derived data / lazy illustrations)
                // until the RHP entry animation ends. First-open cost otherwise lands mid-transition
                // and shows up as a backdrop flicker on the underlying expense view.
                if (!didScreenTransitionEnd) {
                    return null;
                }
                if (isLoading) {
                    return (
                        <ActivityIndicator
                            size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                            style={[styles.flex1]}
                        />
                    );
                }
                return (
                    <SelectionList
                        data={data}
                        onSelectRow={selectOrCreateVendor}
                        confirmButtonOptions={confirmButtonOptions}
                        textInputOptions={{
                            label: translate('common.search'),
                            value: searchValue,
                            onChangeText: setSearchValue,
                            headerMessage,
                        }}
                        shouldScrollToFocusedIndexOnMount={false}
                        ListItem={SingleSelectListItem}
                        listEmptyContent={listEmptyContent}
                        shouldSingleExecuteRowSelect
                    />
                );
            }}
        </StepScreenWrapper>
    );
}

export default withWritableReportOrNotFound(withFullTransactionOrNotFound(IOURequestStepVendor));
