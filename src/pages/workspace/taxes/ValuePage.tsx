import type {AmountEditingRef} from '@components/AmountEditingController/types';
import Button from '@components/Button';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import KeypadAmountEditor from '@components/KeypadAmountEditor';
import ScreenWrapper from '@components/ScreenWrapper';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useGoBackIfFocused from '@hooks/useGoBackIfFocused';
import useLocalize from '@hooks/useLocalize';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {updatePolicyTaxValue, validateTaxValue} from '@libs/actions/TaxRate';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getTaxByID} from '@libs/PolicyUtils';
import Visibility from '@libs/Visibility';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React, {useEffect, useRef, useState} from 'react';

type ValuePageProps = WithPolicyAndFullscreenLoadingProps & PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.TAX_VALUE>;

function ValuePage({
    route: {
        params: {policyID, taxID},
    },
    policy,
}: ValuePageProps) {
    const styles = useThemeStyles();
    const goBackIfFocused = useGoBackIfFocused();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const currentTaxRate = getTaxByID(policy, taxID);
    const defaultValue = currentTaxRate?.value?.replace('%', '');
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const [typedValue, setTypedValue] = useState<string>();
    // The tax rate can load after mount, so the value is derived instead of seeded into state.
    const currentValue = typedValue ?? defaultValue ?? '';
    const [formError, setFormError] = useState('');
    const [rejectedSaveCount, setRejectedSaveCount] = useState(0);
    const isTouchedRef = useRef(false);
    const editorRef = useRef<AmountEditingRef>(null);

    // Re-announce repeated invalid Saves with the same error; the first rejection is announced by the alert itself.
    useAccessibilityAnnouncement(formError, rejectedSaveCount > 1 && !!formError, {
        shouldAnnounceOnNative: true,
        shouldAnnounceOnWeb: true,
        announcementKey: rejectedSaveCount,
    });

    // The editor only reads `value` on mount, so a rate that changes later is pushed in. A value the user typed is kept.
    useEffect(() => {
        if (typedValue !== undefined || defaultValue === undefined || editorRef.current?.getNumber() === defaultValue) {
            return;
        }
        editorRef.current?.updateNumber(defaultValue);
    }, [typedValue, defaultValue]);

    const goBack = () => Navigation.goBack(ROUTES.WORKSPACE_TAX_EDIT.getRoute(policyID, taxID));

    const validate = (value: string) => validateTaxValue({value: value.trim()}, translate).value ?? '';

    const hasValueToSave = !validate(currentValue) && defaultValue !== currentValue;

    const save = () => {
        isTouchedRef.current = true;
        const valueError = validate(currentValue);
        if (valueError) {
            setFormError(valueError);
            setRejectedSaveCount((count) => count + 1);
            return;
        }
        if (defaultValue === currentValue || !policy?.taxRates?.taxes[taxID]) {
            goBack();
            return;
        }
        updatePolicyTaxValue(policyID, taxID, Number(currentValue), policy?.taxRates?.taxes[taxID], getReviewWorkspaceSettingsTaskCompletion());
        goBackIfFocused(ROUTES.WORKSPACE_TAX_EDIT.getRoute(policyID, taxID));
    };

    if (!currentTaxRate) {
        return <NotFoundPage />;
    }

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="ValuePage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.taxes.value')}
                    onBackButtonPress={goBack}
                />

                <KeypadAmountEditor
                    ref={editorRef}
                    value={defaultValue ?? ''}
                    onInputChange={(newValue) => {
                        setTypedValue(newValue);
                        setFormError(isTouchedRef.current ? validate(newValue) : '');
                    }}
                    decimals={CONST.MAX_TAX_RATE_DECIMAL_PLACES}
                    // We increase the amount max length to support the extra decimals.
                    maxLength={CONST.MAX_TAX_RATE_INTEGER_PLACES}
                    errorText={formError}
                    footer={
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAXES.EDIT_VALUE_SAVE}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            size={CONST.BUTTON_SIZE.LARGE}
                            style={styles.w100}
                            onPress={save}
                            shouldShowLoadingImmediatelyOnPress={hasValueToSave}
                        >
                            <Button.KeyboardShortcut />
                            <Button.Text>{translate('workspace.editor.save')}</Button.Text>
                        </Button>
                    }
                >
                    <KeypadAmountEditor.Input
                        ref={(ref) => inputCallbackRef(isTextInputRef(ref) ? ref : null)}
                        accessibilityLabel={translate('workspace.taxes.value')}
                        autoGrowMarginSide="left"
                        style={styles.textAlignRight}
                        onBlur={() => {
                            // Switching browser tab or window also blurs the input, but the user hasn't finished editing.
                            if (!Visibility.isVisible() || !Visibility.hasFocus()) {
                                return;
                            }
                            isTouchedRef.current = true;
                            setFormError(validate(currentValue));
                        }}
                    />
                    <KeypadAmountEditor.Symbol>%</KeypadAmountEditor.Symbol>
                </KeypadAmountEditor>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(ValuePage);
