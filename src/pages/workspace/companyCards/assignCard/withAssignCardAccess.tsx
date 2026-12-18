/** Prevents restricted delegates from mounting assignment screens and running their effects. */
import {useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import ScreenWrapper from '@components/ScreenWrapper';

import CONST from '@src/CONST';

import type {ComponentType} from 'react';

import React from 'react';

function withAssignCardAccess<TProps extends Record<string, unknown>>(WrappedComponent: ComponentType<TProps>) {
    function WithAssignCardAccess(props: TProps) {
        const {isDelegateAccessRestricted} = useDelegateNoAccessState();

        if (isDelegateAccessRestricted) {
            return (
                <ScreenWrapper
                    testID="WithAssignCardAccess"
                    enableEdgeToEdgeBottomSafeAreaPadding
                >
                    <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.SUBMITTER]} />
                </ScreenWrapper>
            );
        }

        return <WrappedComponent {...props} />;
    }

    return WithAssignCardAccess;
}

export default withAssignCardAccess;
