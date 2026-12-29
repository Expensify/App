import useDecisionModal from '@hooks/useDecisionModal';
import useLocalize from '@hooks/useLocalize';

import {setIsUsingImportedState, setPreservedAccount, setPreservedUserSession} from '@libs/actions/App';
import {setShouldForceOffline} from '@libs/actions/Network';
import {rollbackOngoingRequest} from '@libs/actions/PersistedRequests';
import fileURIToPath from '@libs/fileURIToPath';
import {cleanAndTransformState, importState} from '@libs/ImportOnyxStateUtils';
import Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {FileObject} from '@src/types/utils/Attachment';

import React from 'react';
import ReactNativeBlobUtil from 'react-native-blob-util';
import Onyx from 'react-native-onyx';

import type ImportOnyxStateProps from './types';

import BaseImportOnyxState from './BaseImportOnyxState';

function readOnyxFile(fileUri: string) {
    const filePath = fileURIToPath(fileUri);

    return ReactNativeBlobUtil.fs.exists(filePath).then((exists) => {
        if (!exists) {
            throw new Error('File does not exist');
        }
        return ReactNativeBlobUtil.fs.readFile(filePath, 'utf8');
    });
}

export default function ImportOnyxState({setIsLoading}: ImportOnyxStateProps) {
    const {translate} = useLocalize();
    const {showDecisionModal} = useDecisionModal();

    const handleFileRead = (file: FileObject) => {
        if (!file.uri) {
            return;
        }

        setIsLoading(true);
        readOnyxFile(file.uri)
            .then(async (fileContent: string) => {
                rollbackOngoingRequest();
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
                showDecisionModal({
                    title: translate('initialSettingsPage.troubleshoot.invalidFile'),
                    prompt: translate('initialSettingsPage.troubleshoot.invalidFileDescription'),
                    secondOptionText: translate('common.ok'),
                });
            })
            .finally(() => {
                setIsLoading(false);
            });
    };

    return <BaseImportOnyxState onFileRead={handleFileRead} />;
}
