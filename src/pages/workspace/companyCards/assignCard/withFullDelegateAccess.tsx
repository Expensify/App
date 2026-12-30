/**
 * Blocks Limited copilots from the card assignment screens that invite members or reconnect a feed, because the server refuses those actions for them.
 * They can use the other assignment screens on purpose, since product decided that they can assign company cards.
 */
import {useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import ScreenWrapper from '@components/ScreenWrapper';

import CONST from '@src/CONST';

import type {ComponentType} from 'react';

import React from 'react';

function withFullDelegateAccess<TProps extends Record<string, unknown>>(WrappedComponent: ComponentType<TProps>) {
    function WithFullDelegateAccess(props: TProps) {
        const {isDelegateAccessRestricted} = useDelegateNoAccessState();

        if (isDelegateAccessRestricted) {
            return (
                <ScreenWrapper
                    testID="WithFullDelegateAccess"
                    enableEdgeToEdgeBottomSafeAreaPadding
                >
                    <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.SUBMITTER]} />
                </ScreenWrapper>
            );
        }

        return <WrappedComponent {...props} />;
    }

    return WithFullDelegateAccess;
}

export default withFullDelegateAccess;
