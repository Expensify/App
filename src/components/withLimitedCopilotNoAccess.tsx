/** Keeps a Limited Copilot from mounting a screen, so the actions and effects it would start never run. */
import useDynamicBackPath from '@hooks/useDynamicBackPath';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type {DynamicRouteSuffix} from '@src/ROUTES';

import type {ComponentType} from 'react';

import React from 'react';

import {useDelegateNoAccessState} from './DelegateNoAccessModalProvider';
import DelegateNoAccessWrapper from './DelegateNoAccessWrapper';
import ScreenWrapper from './ScreenWrapper';

type LimitedCopilotNoAccessScreenProps = {
    /** Overrides the back button. When omitted, DelegateNoAccessWrapper dismisses the modal on narrow layouts and goes back otherwise */
    onBackButtonPress?: () => void;
};

function LimitedCopilotNoAccessScreen({onBackButtonPress}: LimitedCopilotNoAccessScreenProps) {
    return (
        <ScreenWrapper
            testID="LimitedCopilotNoAccessScreen"
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldEnablePickerAvoiding={false}
        >
            <DelegateNoAccessWrapper
                accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.SUBMITTER]}
                onBackButtonPress={onBackButtonPress}
            />
        </ScreenWrapper>
    );
}

type DynamicLimitedCopilotNoAccessScreenProps = {
    dynamicRouteSuffix: DynamicRouteSuffix;
};

// A dynamic route opened from a deep link has nothing to go back to, so it goes back to the path it was appended to.
function DynamicLimitedCopilotNoAccessScreen({dynamicRouteSuffix}: DynamicLimitedCopilotNoAccessScreenProps) {
    const backPath = useDynamicBackPath(dynamicRouteSuffix);
    return <LimitedCopilotNoAccessScreen onBackButtonPress={() => Navigation.goBack(backPath)} />;
}

function withLimitedCopilotNoAccess<TProps extends Record<string, unknown>>(WrappedComponent: ComponentType<TProps>, dynamicRouteSuffix?: DynamicRouteSuffix) {
    function WithLimitedCopilotNoAccess(props: TProps) {
        const {isDelegateAccessRestricted} = useDelegateNoAccessState();

        if (!isDelegateAccessRestricted) {
            return <WrappedComponent {...props} />;
        }

        if (dynamicRouteSuffix) {
            return <DynamicLimitedCopilotNoAccessScreen dynamicRouteSuffix={dynamicRouteSuffix} />;
        }

        return <LimitedCopilotNoAccessScreen />;
    }

    return WithLimitedCopilotNoAccess;
}

export default withLimitedCopilotNoAccess;
