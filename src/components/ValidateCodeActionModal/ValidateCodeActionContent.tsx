import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import type {ValidateCodeActionContentProps} from './type';
import type {ValidateCodeFormHandle} from './ValidateCodeForm/BaseValidateCodeForm';

import ValidateCodeForm from './ValidateCodeForm';

function ValidateCodeActionContent({
    title,
    descriptionPrimary,
    descriptionSecondary,
    shouldMaskDescription = false,
    onClose,
    shouldShowCloseButton = false,
    validateError,
    shouldAllowResubmittingSameCode,
    validatePendingAction,
    validateCodeActionErrorField,
    handleSubmitForm,
    clearError,
    shouldClearErrorOnClose = true,
    sendValidateCode,
    validateCodeReasonCode,
    isLoading,
    threeDotsMenuItems = [],
    onThreeDotsButtonPress = () => {},
    isPageModal = true,
}: ValidateCodeActionContentProps) {
    const themeStyles = useThemeStyles();
    const validateCodeFormRef = useRef<ValidateCodeFormHandle>(null);
    const [validateCodeAction] = useOnyx(ONYXKEYS.VALIDATE_ACTION_CODE);
    const firstRenderRef = useRef(true);

    useEffect(() => {
        if (!firstRenderRef.current) {
            return;
        }
        firstRenderRef.current = false;

        // The validateCode is account-level, so skip sending if one was already requested within the resend window (e.g. a page reload).
        // When this screen declares a reason, only suppress if the recent request was for the same flow.
        const requestedAt = validateCodeAction?.lastValidateCodeRequestedAt;
        const sentRecently = !!requestedAt && Date.now() - requestedAt < CONST.REQUEST_CODE_DELAY * CONST.MILLISECONDS_PER_SECOND;
        const sentRecentlyForSameReason = sentRecently && (!validateCodeReasonCode || validateCodeAction?.lastValidateCodeReason === validateCodeReasonCode);
        if (sentRecentlyForSameReason) {
            return;
        }

        sendValidateCode();
        // We decide whether to send once, on mount, so later changes to the last request must not run it again
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sendValidateCode]);

    const hide = () => {
        if (shouldClearErrorOnClose) {
            clearError();
        }
        onClose?.();
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            includePaddingTop
            shouldEnableMaxHeight
            testID="ValidateCodeActionContent"
            offlineIndicatorStyle={themeStyles.mtAuto}
            shouldShowOfflineIndicatorInWideScreen
        >
            <Header>
                {!shouldShowCloseButton && <Header.BackButton onPress={hide} />}
                <Header.Title title={title} />
                {threeDotsMenuItems.length > 0 && (
                    <Header.ThreeDotsMenu
                        items={threeDotsMenuItems}
                        onIconPress={onThreeDotsButtonPress}
                        shouldOverlay
                    />
                )}
                {shouldShowCloseButton && <Header.CloseButton onPress={hide} />}
            </Header>

            <ScrollView
                style={[themeStyles.w100, themeStyles.h100, themeStyles.flex1]}
                contentContainerStyle={themeStyles.flexGrow1}
                keyboardShouldPersistTaps="handled"
            >
                <View style={[themeStyles.ph5, themeStyles.mt3, themeStyles.mb5, themeStyles.flex1]}>
                    <Text
                        style={themeStyles.mb3}
                        fsClass={shouldMaskDescription ? CONST.FULLSTORY.CLASS.MASK : undefined}
                    >
                        {descriptionPrimary}
                    </Text>
                    {!!descriptionSecondary && (
                        <Text
                            style={themeStyles.mb3}
                            fsClass={shouldMaskDescription ? CONST.FULLSTORY.CLASS.MASK : undefined}
                        >
                            {descriptionSecondary}
                        </Text>
                    )}
                    <ValidateCodeForm
                        isLoading={isLoading}
                        validatePendingAction={validatePendingAction}
                        validateCodeActionErrorField={validateCodeActionErrorField}
                        validateError={validateError}
                        shouldAllowResubmittingSameCode={shouldAllowResubmittingSameCode}
                        handleSubmitForm={handleSubmitForm}
                        sendValidateCode={sendValidateCode}
                        clearError={clearError}
                        buttonStyles={[themeStyles.justifyContentEnd, themeStyles.flex1]}
                        ref={validateCodeFormRef}
                        isInPageModal={isPageModal}
                    />
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default ValidateCodeActionContent;
