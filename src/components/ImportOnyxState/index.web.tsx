import useDecisionModal from '@hooks/useDecisionModal';
import useLocalize from '@hooks/useLocalize';

import {setIsUsingImportedState, setPreservedAccount, setPreservedUserSession} from '@libs/actions/App';
import {setShouldForceOffline} from '@libs/actions/Network';
import {rollbackOngoingRequest} from '@libs/actions/PersistedRequests';
import {cleanAndTransformState, importState} from '@libs/ImportOnyxStateUtils';
import Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {FileObject} from '@src/types/utils/Attachment';

import React from 'react';
import Onyx from 'react-native-onyx';

import type ImportOnyxStateProps from './types';

import BaseImportOnyxState from './BaseImportOnyxState';

export default function ImportOnyxState({setIsLoading}: ImportOnyxStateProps) {
    const {translate} = useLocalize();
    const {showDecisionModal} = useDecisionModal();

    const showInvalidFileModal = () => {
        showDecisionModal({
            title: translate('initialSettingsPage.troubleshoot.invalidFile'),
            prompt: translate('initialSettingsPage.troubleshoot.invalidFileDescription'),
            secondOptionText: translate('common.ok'),
        });
    };

    const handleFileRead = (file: FileObject) => {
        if (!file.uri) {
            return;
        }

        if (!(file instanceof Blob)) {
            showInvalidFileModal();
            return;
        }

        setIsLoading(true);

        const blob = new Blob([file]);
        const response = new Response(blob);

        response
            .text()
            .then(async (text) => {
                rollbackOngoingRequest();
                const fileContent = text;

                const transformedState = cleanAndTransformState(fileContent);

                const [session, account] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.ACCOUNT]);
                const currentUserSessionCopy = {...session};
                setPreservedUserSession(currentUserSessionCopy);

                if (account) {
                    const currentAccountCopy = {...account};
                    setPreservedAccount(currentAccountCopy);
                }

                setShouldForceOffline(true);

                return importState(transformedState);
            })
            .then(() => {
                setIsUsingImportedState(true);
                Navigation.navigate(ROUTES.HOME);
            })
            .catch((error) => {
                console.error('Error importing state:', error);
                showInvalidFileModal();
            })
            .finally(() => {
                setIsLoading(false);
            });
    };

    return <BaseImportOnyxState onFileRead={handleFileRead} />;
}
