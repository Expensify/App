import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import BulletList from '@components/BulletList';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useBeforeRemove from '@hooks/useBeforeRemove';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getTitleFieldWithFallback} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import updateMultilineInputRange from '@libs/updateMultilineInputRange';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {clearPolicyTitleFieldError, setPolicyDefaultReportTitle} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/ReportsDefaultTitleModalForm';

import {Str} from 'expensify-common';
import React, {useRef} from 'react';
import {View} from 'react-native';

type RulesCustomNamePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.REPORTS_DEFAULT_TITLE>;

function ReportsDefaultTitlePage({route}: RulesCustomNamePageProps) {
    const policyID = route.params.policyID;
    const policy = usePolicy(policyID);

    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const isInputInitializedRef = useRef(false);
    const RULE_EXAMPLE_BULLET_POINTS = [
        translate('workspace.reports.customNameEmailPhoneExample'),
        translate('workspace.reports.customNameStartDateExample'),
        translate('workspace.reports.customNameWorkspaceNameExample'),
        translate('workspace.reports.customNameReportIDExample'),
        translate('workspace.reports.customNameTotalExample'),
    ] as const satisfies string[];

    const titleField = getTitleFieldWithFallback(policy);
    // The default report title is a single-line value, so show any title saved with line breaks on one line.
    const customNameDefaultValue = StringUtils.lineBreaksToSpaces(Str.htmlDecode(titleField?.defaultValue ?? ''));

    const normalizeDefaultTitle = (defaultTitle: string) => StringUtils.lineBreaksToSpaces(defaultTitle).trim();

    const validateCustomName = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REPORTS_DEFAULT_TITLE_MODAL_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.REPORTS_DEFAULT_TITLE_MODAL_FORM> = {};
        // Validate the same single-line value that submitForm saves.
        const defaultTitle = normalizeDefaultTitle(values.defaultTitle);
        if (!defaultTitle) {
            errors[INPUT_IDS.DEFAULT_TITLE] = translate('common.error.fieldRequired');
        } else if (defaultTitle.length > CONST.REPORT_TITLE_FORMULA_LIMIT) {
            errors[INPUT_IDS.DEFAULT_TITLE] = translate('common.error.characterLimitExceedCounter', defaultTitle.length, CONST.REPORT_TITLE_FORMULA_LIMIT);
        }
        return errors;
    };

    const clearTitleFieldError = () => {
        clearPolicyTitleFieldError(policyID);
    };

    // Clear errors when modal is dismissed
    useBeforeRemove(() => {
        clearTitleFieldError();
    });

    const submitForm = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REPORTS_DEFAULT_TITLE_MODAL_FORM>) => {
        // The input can wrap to multiple lines while editing, but the title is a single-line value. Squash any pasted line breaks before saving.
        const defaultTitle = normalizeDefaultTitle(values.defaultTitle);
        if (defaultTitle !== normalizeDefaultTitle(customNameDefaultValue)) {
            setPolicyDefaultReportTitle(policyID, defaultTitle, policy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE], getReviewWorkspaceSettingsTaskCompletion());
        }
        Navigation.goBack();
    };

    const titleError = policy?.errorFields?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE];
    const titleFieldError = getLatestErrorField({errorFields: titleError ?? {}}, 'defaultValue');

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="ReportsDefaultTitlePage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.reports.customNameTitle')} />
                <View style={[styles.renderHTML, styles.flexRow, styles.ph5, styles.pb4]}>
                    <RenderHTML html={translate('workspace.reports.customNameDescription')} />
                </View>
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    style={[styles.flexGrow1, styles.mh5]}
                    formID={ONYXKEYS.FORMS.REPORTS_DEFAULT_TITLE_MODAL_FORM}
                    validate={validateCustomName}
                    onSubmit={submitForm}
                    submitButtonText={translate('common.save')}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                        {(maxAutoGrowHeight) => (
                            <>
                                <OfflineWithFeedback
                                    pendingAction={policy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.pendingFields?.defaultValue}
                                    errors={titleFieldError}
                                    errorRowStyles={styles.mh0}
                                    onClose={clearTitleFieldError}
                                >
                                    <InputWrapper
                                        InputComponent={TextInput}
                                        role={CONST.ROLE.PRESENTATION}
                                        inputID={INPUT_IDS.DEFAULT_TITLE}
                                        defaultValue={customNameDefaultValue}
                                        shouldFollowStoredValue
                                        label={translate('workspace.reports.customNameInputLabel')}
                                        aria-label={translate('workspace.reports.customNameInputLabel')}
                                        maxAutoGrowHeight={maxAutoGrowHeight}
                                        spellCheck={false}
                                        autoFocus
                                        autoGrowSingleLine
                                        ref={(el: BaseTextInputRef | null): void => {
                                            if (!isInputInitializedRef.current) {
                                                updateMultilineInputRange(el);
                                            }
                                            isInputInitializedRef.current = true;
                                        }}
                                    />
                                </OfflineWithFeedback>
                                {/* The examples stay right under the input, inside the measured content, so the input only grows into the space left below them. */}
                                <BulletList
                                    items={RULE_EXAMPLE_BULLET_POINTS}
                                    header={translate('workspace.reports.reportsCustomTitleExamples')}
                                />
                            </>
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default ReportsDefaultTitlePage;
