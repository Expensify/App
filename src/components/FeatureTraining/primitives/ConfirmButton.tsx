import {useFeatureTrainingActions} from '@components/FeatureTraining/context';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

type ConfirmButtonProps = {
    /** Text label shown on the confirm button */
    children: string;

    /** Sentry label for the confirm button */
    sentryLabel: SentryLabel;

    /** Style for the button container, e.g. flex1 when sharing a ButtonRow */
    style?: StyleProp<ViewStyle>;
};

function ConfirmButton({children, sentryLabel, style}: ConfirmButtonProps) {
    const {handleConfirm} = useFeatureTrainingActions();

    return (
        <FormAlertWithSubmitButton
            onSubmit={handleConfirm}
            buttonText={children}
            enabledWhenOffline
            sentryLabel={sentryLabel}
            containerStyles={style}
        />
    );
}

ConfirmButton.displayName = 'FeatureTraining.ConfirmButton';

export default ConfirmButton;
