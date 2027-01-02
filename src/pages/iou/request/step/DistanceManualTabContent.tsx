import type {AmountEditingRef} from '@components/AmountEditingController';
import Button from '@components/Button';
import KeypadAmountEditor from '@components/KeypadAmountEditor';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {Unit} from '@src/types/onyx/Policy';

import React, {useState} from 'react';

type DistanceManualTabContentProps = {
    currentDistance: number | undefined;
    distanceUnit: Unit;
    onSubmit: () => void;

    /** Whether the distance is being saved, which shows a spinner on Save */
    isSaving: boolean;

    manualFormError: string;
    onInputChange: (value: string) => void;
    manualTextInputRef: React.RefObject<BaseTextInputRef | null>;
    manualNumberFormRef: React.RefObject<AmountEditingRef | null>;
};

function DistanceManualTabContent({
    currentDistance,
    distanceUnit,
    onSubmit,
    isSaving,
    manualFormError,
    onInputChange,
    manualTextInputRef,
    manualNumberFormRef,
}: DistanceManualTabContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isExtraSmallScreenHeight} = useResponsiveLayout();
    const {inputCallbackRef} = useAutoFocusInput();

    // The editor resets itself when `value` becomes empty, so only the mount-time distance is passed. A distance that becomes
    // unavailable later (for example while a new route is being calculated) must keep what the user typed, and later
    // distances reach the input through `manualNumberFormRef.updateNumber`.
    const [seedDistance] = useState(() => currentDistance?.toString() ?? '');

    const setInputRef = (ref: BaseTextInputRef | null) => {
        // eslint-disable-next-line no-param-reassign -- Assign to ref's .current which is a safe mutation, not a true parameter reassignment
        manualTextInputRef.current = ref;
        inputCallbackRef(isTextInputRef(ref) ? ref : null);
    };

    return (
        <KeypadAmountEditor
            ref={manualNumberFormRef}
            value={seedDistance}
            onInputChange={onInputChange}
            decimals={CONST.DISTANCE_DECIMAL_PLACES}
            errorText={manualFormError}
            shouldUseDynamicFontSize
            // The surrounding ScreenWrapper already applies the bottom safe area
            addBottomSafeAreaPadding={false}
            footer={
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={isExtraSmallScreenHeight ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.LARGE}
                    style={styles.w100}
                    onPress={onSubmit}
                    isLoading={isSaving}
                    testID="next-button"
                    sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.DISTANCE_MANUAL_NEXT_BUTTON}
                >
                    <Button.KeyboardShortcut allowBubble={false} />
                    <Button.Text>{translate('common.save')}</Button.Text>
                </Button>
            }
        >
            <KeypadAmountEditor.Input
                ref={setInputRef}
                accessibilityLabel={`${translate('common.distance')} (${translate(`common.${distanceUnit}`)})`}
            />
            <KeypadAmountEditor.Symbol textStyle={styles.textSupporting}>{distanceUnit}</KeypadAmountEditor.Symbol>
        </KeypadAmountEditor>
    );
}

DistanceManualTabContent.displayName = 'DistanceManualTabContent';

export default DistanceManualTabContent;
