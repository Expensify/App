/**
 * Lets a tester point the app at a different API server, and disables the choice on builds where the environment pins one.
 */
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/ListItem/types';
import Text from '@components/Text';

import useActiveServer from '@hooks/useActiveServer';
import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {doServersShareDatabase} from '@libs/ApiUtils';
import type {Server} from '@libs/ApiUtils';
import {isQAAuthConfigured} from '@libs/CloudflareAccess/Config';
import Navigation from '@libs/Navigation/Navigation';

import {setActiveServer} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';

import React, {useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

type ServerListItem = ListItem & {keyForList: Server};

type ServerSelectorProps = {
    shouldAddBottomSafeAreaPadding?: boolean;
    backToRoute?: Route;
};

function ServerSelector({shouldAddBottomSafeAreaPadding = false, backToRoute}: ServerSelectorProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {activeServer, isPinnedByEnvironment, isStagingIgnored, isQASelectable} = useActiveServer();

    // The resolved server arrives a tick after mount, so it cannot seed this state
    const [pickedServer, setPickedServer] = useState<Server>();
    const selectedServer = pickedServer ?? activeServer;

    const canPickQA = isQASelectable && isQAAuthConfigured();
    const offeredServers = [CONST.SERVER.PRODUCTION, ...(isStagingIgnored ? [] : [CONST.SERVER.STAGING]), ...(canPickQA ? [CONST.SERVER.QA] : [])];

    // A pinned build can be on a server the list would not otherwise offer
    const listedServers = offeredServers.includes(activeServer) ? offeredServers : [...offeredServers, activeServer];

    const servers: ServerListItem[] = listedServers.map((server) => ({
        text: translate(`initialSettingsPage.troubleshoot.servers.${server}.label`),
        alternateText: translate(`initialSettingsPage.troubleshoot.servers.${server}.description`),
        keyForList: server,
        isSelected: selectedServer === server,
    }));

    const goBack = () => Navigation.goBack(backToRoute, {compareParams: false});

    const isSavingRef = useRef(false);

    const saveAndGoBack = async () => {
        // Ctrl+Enter still reaches the list while the warning is open
        if (isSavingRef.current) {
            return;
        }
        isSavingRef.current = true;

        try {
            const [session, credentials] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.CREDENTIALS]);

            // Signing out drops changes still queued offline
            if (!!session?.authToken && !doServersShareDatabase(activeServer, selectedServer)) {
                const result = await showConfirmModal({
                    settleOnSessionChange: true,
                    title: translate('common.areYouSure'),
                    prompt: translate('initialSettingsPage.troubleshoot.confirmServerChangeDescription'),
                    confirmText: translate('initialSettingsPage.signOut'),
                    cancelText: translate('common.cancel'),
                    shouldShowCancelButton: true,
                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                });
                if (result.action !== ModalActions.CONFIRM) {
                    isSavingRef.current = false;
                    setPickedServer(undefined);
                    return;
                }
            }

            setActiveServer(selectedServer, activeServer, session, credentials);
            goBack();
        } catch (error) {
            isSavingRef.current = false;
            throw error;
        }
        isSavingRef.current = false;
    };

    const confirmButtonOptions = {
        showButton: !isPinnedByEnvironment,
        text: translate('common.save'),
        onConfirm: saveAndGoBack,
        isDisabled: selectedServer === activeServer,
    };

    return (
        <>
            <HeaderWithBackButtonAndTitle
                title={translate('initialSettingsPage.troubleshoot.server')}
                onBackButtonPress={goBack}
            />
            <SelectionList
                data={servers}
                ListItem={SingleSelectListItem}
                onSelectRow={(server: ServerListItem) => setPickedServer(server.keyForList)}
                shouldSingleExecuteRowSelect
                confirmButtonOptions={confirmButtonOptions}
                isDisabled={isPinnedByEnvironment}
                customListHeaderContent={
                    isPinnedByEnvironment ? <Text style={[styles.mh5, styles.mv3]}>{translate('initialSettingsPage.troubleshoot.serverPinnedDescription')}</Text> : undefined
                }
                initiallyFocusedItemKey={activeServer}
                addBottomSafeAreaPadding={shouldAddBottomSafeAreaPadding}
            />
        </>
    );
}

export default ServerSelector;
