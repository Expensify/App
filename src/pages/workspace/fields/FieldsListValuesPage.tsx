import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import type {ReportFieldListValueRowData} from '@components/Tables/WorkspaceReportFieldListValuesTable';
import WorkspaceReportFieldListValuesTable from '@components/Tables/WorkspaceReportFieldListValuesTable';
import Text from '@components/Text';

import useCleanupSelectedOptions from '@hooks/useCleanupSelectedOptions';
import useConfirmModal from '@hooks/useConfirmModal';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useFilteredSelection from '@hooks/useFilteredSelection';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useOnyx from '@hooks/useOnyx';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {
    deleteReportFieldsListValue,
    removeReportFieldListValue,
    setInitialCreateReportFieldsForm,
    setReportFieldsListValueEnabled,
    updateReportFieldListValueEnabled as updateReportFieldListValueEnabledReportField,
} from '@libs/actions/Policy/ReportField';
import Navigation from '@libs/Navigation/Navigation';
import type {PolicyFeature} from '@libs/PolicyUtils';
import {getReportFieldKey} from '@libs/ReportUtils';
import {hasUnsavedReportFieldDraft, isReportFieldDraftRoute, isReportFieldImportedFromIntegration, isReportFieldTargetValid} from '@libs/WorkspaceReportFieldUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route as Routes} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {useNavigation, useRoute} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';

type FieldsListValuesPageProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    reportFieldID?: string;
    isInvoicePage: boolean;
    featureName: ValueOf<typeof CONST.POLICY.MORE_FEATURES>;
    policyFeature: PolicyFeature;
    createRoute: Routes;
    getValueSettingsRoute: (isInvoiceRoute: boolean, policyID: string, valueIndex: number, reportFieldID?: string) => Routes;
    getAddValueRoute: (isInvoiceRoute: boolean, policyID: string, reportFieldID?: string) => Routes;
    testID: string;
};

type FieldsListValuesTableHeaderProps = {
    /** Action buttons to display in a separate row when needed */
    headerButtons: React.ReactNode;
    /** Whether to render the action buttons above the list subtitle */
    shouldDisplayButtonsInSeparateLine: boolean;
    /** Translated subtitle for the current field type */
    subtitle: string;
};

function FieldsListValuesTableHeader({headerButtons, shouldDisplayButtonsInSeparateLine, subtitle}: FieldsListValuesTableHeaderProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();

    return (
        <>
            {shouldDisplayButtonsInSeparateLine && <View style={pageGutter}>{headerButtons}</View>}
            <View style={[styles.ph5, styles.pb5, styles.pt3]}>
                <Text style={[styles.sidebarLinkText, styles.optionAlternateText]}>{subtitle}</Text>
            </View>
        </>
    );
}

function FieldsListValuesPage({
    policy,
    policyID,
    reportFieldID,
    isInvoicePage,
    featureName,
    policyFeature,
    createRoute,
    getValueSettingsRoute,
    getAddValueRoute,
    testID,
}: FieldsListValuesPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout here to use the mobile selection mode on small screens only
    // See https://github.com/Expensify/App/issues/48724 for more details
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const [formDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT);
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const {showConfirmModal} = useConfirmModal();
    const {canWrite, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, policyFeature);
    const navigation = useNavigation();
    const route = useRoute();
    const isCreatingField = !reportFieldID;
    const backToRoute = isCreatingField ? createRoute : undefined;

    // Add field normally sits below this page and guards the new field's draft. After a refresh on this page, Add field isn't rebuilt
    // underneath it, so this page guards the draft itself whenever it's the first screen of the stack. Only one of them asks at a time.
    useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => isCreatingField && navigation.getState()?.routes.at(0)?.key === route.key && hasUnsavedReportFieldDraft(formDraft),
        onConfirm: () => setInitialCreateReportFieldsForm(),
        onTabSwitchDiscard: () => setInitialCreateReportFieldsForm(),
        shouldPromptWhenUnfocused: isCreatingField,
        // Browser back from here can return to Add field, which picks up the same draft
        isRouteInFlow: (restoredRoute) => isReportFieldDraftRoute(restoredRoute, policyID, isInvoicePage),
    });

    const reportField = reportFieldID ? policy?.fieldList?.[getReportFieldKey(reportFieldID)] : undefined;
    const isImportedReportField = isReportFieldImportedFromIntegration(reportField, policy);
    const expectedTarget = isInvoicePage ? CONST.REPORT_FIELD_TARGETS.INVOICE : CONST.REPORT_FIELD_TARGETS.EXPENSE;
    const isReportFieldInvalid = !!reportFieldID && (!reportField || !isReportFieldTargetValid(reportField, expectedTarget));
    const listInputSubtitleKey = isInvoicePage ? 'workspace.invoiceFields.listInputSubtitle' : 'workspace.reportFields.listInputSubtitle';

    let reportFieldValues: string[];
    let reportFieldDisabledValues: boolean[];
    if (reportFieldID) {
        const reportFieldKey = getReportFieldKey(reportFieldID);
        reportFieldValues = Object.values(policy?.fieldList?.[reportFieldKey]?.values ?? {});
        reportFieldDisabledValues = Object.values(policy?.fieldList?.[reportFieldKey]?.disabledOptions ?? {});
    } else {
        reportFieldValues = formDraft?.listValues ?? [];
        reportFieldDisabledValues = formDraft?.disabledListValues ?? [];
    }
    const [listValues, disabledListValues] = [reportFieldValues, reportFieldDisabledValues];

    const updateReportFieldListValueEnabled = (value: boolean, valueIndex: number) => {
        if (reportFieldID) {
            updateReportFieldListValueEnabledReportField({
                policy,
                reportFieldID,
                valueIndexes: [Number(valueIndex)],
                enabled: value,
            });
            return;
        }

        setReportFieldsListValueEnabled({
            valueIndexes: [valueIndex],
            enabled: value,
            disabledListValues,
        });
    };

    const openListValuePage = (valueIndex: number) => {
        Navigation.navigate(getValueSettingsRoute(isInvoicePage, policyID, valueIndex, reportFieldID));
    };

    const listValueRows: ReportFieldListValueRowData[] = listValues.map((value, index) => ({
        keyForList: value,
        value,
        name: value,
        index,
        enabled: !disabledListValues.at(index),
        isLocked: !canWrite,
        isSwitchDisabled: !canWrite,
        action: () => openListValuePage(index),
        onToggleEnabled: (enabled: boolean) => updateReportFieldListValueEnabled(enabled, index),
        onDisabledSwitchPress: withReadOnlyFallback(),
    }));

    const listValueRowsKeyed = listValueRows.reduce<Record<string, ReportFieldListValueRowData>>((acc, row) => {
        acc[row.keyForList] = row;
        return acc;
    }, {});

    // listValueRowsKeyed keeps the last row of a duplicated value, but the bulk actions need the first index, like listValues.indexOf
    const listValueIndexByValue = new Map<string, number>();
    for (const [index, value] of listValues.entries()) {
        if (!listValueIndexByValue.has(value)) {
            listValueIndexByValue.set(value, index);
        }
    }
    const getListValueIndex = (value: string) => listValueIndexByValue.get(value) ?? -1;

    const filterListValueRow = (row?: ReportFieldListValueRowData) => !!row;
    const [selectedKeys, setSelectedKeys] = useFilteredSelection(listValueRowsKeyed, filterListValueRow);

    const clearTableSelection = () => {
        setSelectedKeys((prevSelectedKeys) => (prevSelectedKeys.length > 0 ? [] : prevSelectedKeys));
    };

    useCleanupSelectedOptions(clearTableSelection);

    useSearchBackPress({
        onClearSelection: clearTableSelection,
        onNavigationCallBack: () => Navigation.goBack(backToRoute),
    });

    const icons = useMemoizedLazyExpensifyIcons(['Checkmark', 'Close', 'Plus', 'Trashcan']);

    const handleDeleteValues = () => {
        const valuesToDelete = selectedKeys.map((value) => getListValueIndex(value)).filter((index) => index !== -1);

        if (reportFieldID) {
            removeReportFieldListValue({
                policy,
                reportFieldID,
                valueIndexes: valuesToDelete,
            });
        } else {
            deleteReportFieldsListValue({
                valueIndexes: valuesToDelete,
                listValues,
                disabledListValues,
            });
        }

        clearTableSelection();
    };

    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    if (isReportFieldInvalid) {
        return <NotFoundPage />;
    }

    const getHeaderButtons = () => {
        const options: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>> = [];
        if (canWrite && (isSmallScreenWidth ? isMobileSelectionModeEnabled : selectedKeys.length > 0)) {
            if (selectedKeys.length > 0 && !isImportedReportField) {
                options.push({
                    icon: icons.Trashcan,
                    text: translate(selectedKeys.length === 1 ? 'workspace.reportFields.deleteValue' : 'workspace.reportFields.deleteValues'),
                    value: CONST.POLICY.BULK_ACTION_TYPES.DELETE,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.LIST_VALUES_BULK_ACTIONS_DELETE,
                    shouldSkipFocusRestore: true,
                    onSelected: () => {
                        showConfirmModal({
                            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                            title: translate(selectedKeys.length === 1 ? 'workspace.reportFields.deleteValue' : 'workspace.reportFields.deleteValues'),
                            prompt: translate(selectedKeys.length === 1 ? 'workspace.reportFields.deleteValuePrompt' : 'workspace.reportFields.deleteValuesPrompt'),
                            confirmText: translate('common.delete'),
                            cancelText: translate('common.cancel'),
                        }).then((result) => {
                            if (result.action !== ModalActions.CONFIRM) {
                                return;
                            }

                            handleDeleteValues();
                        });
                    },
                });
            }

            const enabledValues = selectedKeys.filter((value) => {
                const index = getListValueIndex(value);
                return index !== -1 && !disabledListValues.at(index);
            });

            if (enabledValues.length > 0) {
                const valuesToDisable = selectedKeys.reduce<number[]>((acc, value) => {
                    const index = getListValueIndex(value);
                    if (index !== -1 && !disabledListValues.at(index)) {
                        acc.push(index);
                    }

                    return acc;
                }, []);

                options.push({
                    icon: icons.Close,
                    text: translate(enabledValues.length === 1 ? 'workspace.reportFields.disableValue' : 'workspace.reportFields.disableValues'),
                    value: CONST.POLICY.BULK_ACTION_TYPES.DISABLE,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.LIST_VALUES_BULK_ACTIONS.DISABLE,
                    onSelected: () => {
                        clearTableSelection();

                        if (reportFieldID) {
                            updateReportFieldListValueEnabledReportField({
                                policy,
                                reportFieldID,
                                valueIndexes: valuesToDisable,
                                enabled: false,
                            });
                            return;
                        }

                        setReportFieldsListValueEnabled({
                            valueIndexes: valuesToDisable,
                            enabled: false,
                            disabledListValues,
                        });
                    },
                });
            }

            const disabledValues = selectedKeys.filter((value) => {
                const index = getListValueIndex(value);
                return index !== -1 && disabledListValues.at(index);
            });

            if (disabledValues.length > 0) {
                const valuesToEnable = selectedKeys.reduce<number[]>((acc, value) => {
                    const index = getListValueIndex(value);
                    if (index !== -1 && disabledListValues.at(index)) {
                        acc.push(index);
                    }

                    return acc;
                }, []);

                options.push({
                    icon: icons.Checkmark,
                    text: translate(disabledValues.length === 1 ? 'workspace.reportFields.enableValue' : 'workspace.reportFields.enableValues'),
                    value: CONST.POLICY.BULK_ACTION_TYPES.ENABLE,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.LIST_VALUES_BULK_ACTIONS.ENABLE,
                    onSelected: () => {
                        clearTableSelection();

                        if (reportFieldID) {
                            updateReportFieldListValueEnabledReportField({
                                policy,
                                reportFieldID,
                                valueIndexes: valuesToEnable,
                                enabled: true,
                            });
                            return;
                        }

                        setReportFieldsListValueEnabled({
                            valueIndexes: valuesToEnable,
                            enabled: true,
                            disabledListValues,
                        });
                    },
                });
            }

            return (
                <ButtonWithDropdownMenu
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.LIST_VALUES_BULK_ACTIONS_DROPDOWN}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => null}
                    shouldAlwaysShowDropdownMenu
                    size={CONST.BUTTON_SIZE.MEDIUM}
                    customText={translate('workspace.common.selected', {count: selectedKeys.length})}
                    options={options}
                    isSplitButton={false}
                    style={shouldDisplayButtonsInSeparateLine ? [styles.flexGrow1, styles.mb3] : styles.pr2}
                    isDisabled={!selectedKeys.length}
                />
            );
        }

        if (canWrite && !isImportedReportField) {
            return (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.LIST_VALUES_ADD_VALUE}
                    style={shouldDisplayButtonsInSeparateLine ? [styles.flexGrow1, styles.mb3] : styles.pr2}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => Navigation.navigate(getAddValueRoute(isInvoicePage, policyID, reportFieldID))}
                >
                    <Button.Icon src={icons.Plus} />
                    <Button.Text>{translate('workspace.reportFields.addValue')}</Button.Text>
                </Button>
            );
        }
    };

    const selectionModeHeader = isMobileSelectionModeEnabled && isSmallScreenWidth;
    const headerButtons = getHeaderButtons();
    const tableHeaderComponent = (
        <FieldsListValuesTableHeader
            headerButtons={headerButtons}
            shouldDisplayButtonsInSeparateLine={shouldDisplayButtonsInSeparateLine}
            subtitle={translate(listInputSubtitleKey)}
        />
    );

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={featureName}
            policyFeature={policyFeature}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={styles.defaultModalContainer}
                testID={testID}
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate(selectionModeHeader ? 'common.selectMultiple' : 'workspace.reportFields.listValues')}
                    onBackButtonPress={() => {
                        if (isMobileSelectionModeEnabled) {
                            clearTableSelection();
                            turnOffMobileSelectionMode();
                            return;
                        }
                        Navigation.goBack(backToRoute);
                    }}
                >
                    {!shouldDisplayButtonsInSeparateLine && headerButtons}
                </HeaderWithBackButtonAndTitle>
                {isInvoicePage && tableHeaderComponent}
                <WorkspaceReportFieldListValuesTable
                    listValues={listValueRows}
                    selectionEnabled={canWrite}
                    selectedKeys={selectedKeys}
                    headerComponent={isInvoicePage ? undefined : tableHeaderComponent}
                    onRowSelectionChange={setSelectedKeys}
                    isInvoicePage={isInvoicePage}
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default FieldsListValuesPage;
