import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import type {FormOnyxValues} from '@components/Form/types';
import Header from '@components/Header';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';

import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import {useReportName} from '@hooks/useReportNames';
import useSaveReportField from '@hooks/useSaveReportField';
import useSubmittedAndForwardedReportActions from '@hooks/useSubmittedAndForwardedReportActions';

import {deleteReportField} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {EditRequestNavigatorParamList} from '@libs/Navigation/types';
import {isPolicyFieldListEmpty} from '@libs/PolicyUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {
    getReportFieldFromReportNameValuePairs,
    getReportFieldKey,
    getTitleFieldWithFallback,
    isGroupPolicyExpenseReport,
    isInvoiceReport,
    isReportFieldDisabledForUser,
    isReportFieldOfTypeTitle,
    isReportFieldTargetMatchingReport,
} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {loginSelector} from '@src/selectors/PersonalDetails';

import {Str} from 'expensify-common';
import React from 'react';

import EditReportFieldDate from './EditReportFieldDate';
import EditReportFieldDropdown from './EditReportFieldDropdown';
import EditReportFieldText from './EditReportFieldText';

type DynamicEditReportFieldPageProps = PlatformStackScreenProps<EditRequestNavigatorParamList, typeof SCREENS.EDIT_REQUEST.DYNAMIC_REPORT_FIELD>;

function DynamicEditReportFieldPage({route}: DynamicEditReportFieldPageProps) {
    const {reportID, policyID} = route.params;
    const fieldKey = getReportFieldKey(route.params.fieldID);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.EDIT_REPORT_FIELD.path);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const derivedReportName = useReportName(reportID);
    const saveReportField = useSaveReportField(report, policy);

    const isTitleField = route.params.fieldID === CONST.REPORT_FIELD_TITLE_FIELD_ID;
    const reportFieldFromNVP = getReportFieldFromReportNameValuePairs(reportNameValuePairs, fieldKey) ?? getReportFieldFromReportNameValuePairs(reportNameValuePairs, route.params.fieldID);
    let reportField =
        reportFieldFromNVP ?? report?.fieldList?.[fieldKey] ?? report?.fieldList?.[route.params.fieldID] ?? policy?.fieldList?.[fieldKey] ?? policy?.fieldList?.[route.params.fieldID];
    let policyField = policy?.fieldList?.[fieldKey] ?? policy?.fieldList?.[route.params.fieldID] ?? reportField;

    // If the title field is missing, use fallback so that it can still be edited and matches the OldDot behavior.
    if (isTitleField && !reportField && !policyField) {
        const fallbackTitleField = getTitleFieldWithFallback(policy);
        reportField = fallbackTitleField;
        policyField = fallbackTitleField;
    }

    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [reportOwnerLogin] = usePersonalDetail(report?.ownerAccountID, loginSelector);
    const [reportManagerLogin] = usePersonalDetail(report?.managerID, loginSelector);
    const submittedAndForwardedActions = useSubmittedAndForwardedReportActions(reportID);
    const isDisabled =
        isReportFieldDisabledForUser(report, reportField, policy, currentUserAccountID, rules, reportOwnerLogin, reportManagerLogin, submittedAndForwardedActions) &&
        reportField?.type !== CONST.REPORT_FIELD_TYPES.FORMULA;
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);
    const isReportFieldTitle = isReportFieldOfTypeTitle(reportField);
    const isReportFieldsFeatureEnabled = report?.type === CONST.REPORT.TYPE.INVOICE ? policy?.areInvoiceFieldsEnabled : policy?.areReportFieldsEnabled;
    const reportFieldsEnabled = ((isGroupPolicyExpenseReport(report, policy?.type) || isInvoiceReport(report)) && !!isReportFieldsFeatureEnabled) || isReportFieldTitle;

    if (!reportFieldsEnabled || !reportField || !policyField || !report || !isReportFieldTargetMatchingReport(report, reportField) || isDisabled) {
        return (
            <ScreenWrapper
                includeSafeAreaPaddingBottom={false}
                shouldEnableMaxHeight
                testID="DynamicEditReportFieldPage"
            >
                <FullPageNotFoundView shouldShow />
            </ScreenWrapper>
        );
    }

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    const handleReportFieldDelete = async () => {
        const result = await showConfirmModal({
            title: translate('workspace.reportFields.delete'),
            prompt: translate('workspace.reportFields.deleteConfirmation'),
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            shouldEnableNewFocusManagement: true,
        });
        if (result.action !== ModalActions.CONFIRM) {
            return;
        }
        Navigation.setNavigationActionToMicrotaskQueue(() => {
            goBack();
            setTimeout(() => {
                deleteReportField({report, reportField, policy, getCurrencyDecimals});
            }, CONST.ANIMATED_TRANSITION);
        });
    };

    // Provide a default when the report name and the policy field list are empty

    const fieldValue = isReportFieldTitle
        ? getReportName(report, derivedReportName) || (isPolicyFieldListEmpty(policy) ? CONST.REPORT.DEFAULT_EXPENSE_REPORT_NAME : '')
        : (reportField.value ?? reportField.defaultValue);

    const handleReportFieldChange = (form: FormOnyxValues<typeof ONYXKEYS.FORMS.REPORT_FIELDS_EDIT_FORM>) => {
        const value = form[fieldKey];
        if ((fieldValue ?? '').trim() === value?.trim()) {
            goBack();
            return;
        }

        saveReportField(reportField, value);
        goBack();
    };

    const isReportFieldDeletable = reportField.deletable && reportField?.fieldID !== CONST.REPORT_FIELD_TITLE_FIELD_ID;

    const fieldName = Str.UCFirst(reportField.name);

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            testID="DynamicEditReportFieldPage"
        >
            <HeaderWithBackButtonAndTitle
                title={fieldName}
                onBackButtonPress={goBack}
            >
                {isReportFieldDeletable && (
                    <Header.ThreeDotsMenu
                        items={[
                            {
                                icon: icons.Trashcan,
                                text: translate('common.delete'),
                                onSelected: () => {
                                    handleReportFieldDelete();
                                },
                                shouldCallAfterModalHide: true,
                                sentryLabel: CONST.SENTRY_LABEL.REPORT.EDIT_REPORT_FIELD_DELETE,
                            },
                        ]}
                    />
                )}
            </HeaderWithBackButtonAndTitle>

            {(reportField.type === CONST.REPORT_FIELD_TYPES.TEXT || isReportFieldTitle) && (
                <EditReportFieldText
                    fieldName={reportField.name}
                    fieldKey={fieldKey}
                    fieldValue={fieldValue}
                    isRequired={!isReportFieldDeletable}
                    onSubmit={handleReportFieldChange}
                    fieldList={policy?.fieldList}
                />
            )}

            {reportField.type === CONST.REPORT_FIELD_TYPES.DATE && (
                <EditReportFieldDate
                    fieldName={Str.UCFirst(reportField.name)}
                    fieldKey={fieldKey}
                    fieldValue={fieldValue}
                    isRequired={!reportField.deletable}
                    onSubmit={handleReportFieldChange}
                />
            )}

            {reportField.type === CONST.REPORT_FIELD_TYPES.LIST && (
                <EditReportFieldDropdown
                    fieldKey={fieldKey}
                    fieldValue={fieldValue}
                    fieldOptions={policyField.values.filter((_value: string, index: number) => !policyField.disabledOptions?.at(index))}
                    onSubmit={handleReportFieldChange}
                />
            )}

            {reportField.type === CONST.REPORT_FIELD_TYPES.FORMULA && !isReportFieldTitle && (
                <EditReportFieldText
                    fieldName={reportField.name}
                    fieldKey={fieldKey}
                    fieldValue={fieldValue}
                    isRequired={!isReportFieldDeletable}
                    onSubmit={handleReportFieldChange}
                    fieldList={policy?.fieldList}
                    disabled
                />
            )}
        </ScreenWrapper>
    );
}

export default DynamicEditReportFieldPage;
