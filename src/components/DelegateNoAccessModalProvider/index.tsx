// This component is memoized by the React Compiler

import RenderHTML from '@components/RenderHTML';

import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import AccountUtils from '@libs/AccountUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {PropsWithChildren} from 'react';

// This component is memoized by the React Compiler
/* eslint-disable hosted/jsx-no-constructed-context-values */
import {createContext, useContext} from 'react';
import {View} from 'react-native';

import type {DelegateNoAccessActionsContextType, DelegateNoAccessStateContextType} from './types';

import {defaultDelegateNoAccessActionsContextValue, defaultDelegateNoAccessStateContextValue} from './default';

const DelegateNoAccessStateContext = createContext<DelegateNoAccessStateContextType>(defaultDelegateNoAccessStateContextValue);
const DelegateNoAccessActionsContext = createContext<DelegateNoAccessActionsContextType>(defaultDelegateNoAccessActionsContextValue);

function DelegateNoAccessModalProvider({children}: PropsWithChildren) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const currentUserDetails = useCurrentUserPersonalDetails();
    const delegatorEmail = currentUserDetails?.login ?? '';
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const isActingAsDelegate = !!account?.delegatedAccess?.delegate;
    const isDelegateAccessRestricted = isActingAsDelegate && AccountUtils.isDelegateOnlySubmitter(account);
    const {showConfirmModal} = useConfirmModal();

    const stateValue = {
        isActingAsDelegate,
        isDelegateAccessRestricted,
    };

    const showDelegateNoAccessModal = () => {
        const delegateNoAccessPrompt = (
            <View style={[styles.renderHTML, styles.flexRow]}>
                <RenderHTML html={translate('delegate.notAllowedMessage', delegatorEmail)} />
            </View>
        );

        showConfirmModal({
            settleOnSessionChange: true,
            id: 'delegate-no-access-modal',
            title: translate('delegate.notAllowed'),
            prompt: delegateNoAccessPrompt,
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const actionsValue = {
        showDelegateNoAccessModal,
    };

    return (
        <DelegateNoAccessStateContext.Provider value={stateValue}>
            <DelegateNoAccessActionsContext.Provider value={actionsValue}>{children}</DelegateNoAccessActionsContext.Provider>
        </DelegateNoAccessStateContext.Provider>
    );
}

function useDelegateNoAccessState(): DelegateNoAccessStateContextType {
    return useContext(DelegateNoAccessStateContext);
}

function useDelegateNoAccessActions(): DelegateNoAccessActionsContextType {
    return useContext(DelegateNoAccessActionsContext);
}

export default DelegateNoAccessModalProvider;
export {useDelegateNoAccessState, useDelegateNoAccessActions};
