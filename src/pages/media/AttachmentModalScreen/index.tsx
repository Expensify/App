import Log from '@libs/Log';

import SCREENS from '@src/SCREENS';

import React, {useContext} from 'react';

import type {AttachmentModalScreenProps, AttachmentModalScreenType} from './types';

import AttachmentModalContext from './AttachmentModalContext';
import BillingReceiptModalContent from './routes/BillingReceiptModalContent';
import ProfileAvatarModalContent from './routes/ProfileAvatarModalContent';
import ReportAddAttachmentModalContent from './routes/report/ReportAddAttachmentModalContent';
import ReportAttachmentModalContent from './routes/report/ReportAttachmentModalContent';
import ReportAvatarModalContent from './routes/report/ReportAvatarModalContent';
import ShareDetailsAttachmentModalContent from './routes/ShareDetailsAttachmentModalContent';
import TransactionReceiptModalContent from './routes/TransactionReceiptModalContent';
import WorkspaceAvatarModalContent from './routes/WorkspaceAvatarModalContent';
import WorkspaceDocumentModalContent from './routes/WorkspaceDocumentModalContent';

/**
 * The route and navigation props are typed for every attachment screen at once, so TypeScript cannot narrow them from the route name.
 * The navigator always passes a route and a navigation that belong to the same screen, so the route name is enough to tell which screen they are for.
 */
function isScreenProps<Props extends {route: {name: string}}, Screen extends AttachmentModalScreenType>(
    props: Props,
    ...screens: Screen[]
): props is Props & AttachmentModalScreenProps<Screen> {
    return screens.some((screen) => screen === props.route.name);
}

/**
 * The attachment modal screen can take various different shapes. This is the main screen component that receives the route and
 * navigation props from the parent screen and renders the correct modal content based on the route.
 */
function AttachmentModalScreen<Screen extends AttachmentModalScreenType>({route, navigation}: AttachmentModalScreenProps<Screen>) {
    const attachmentsContext = useContext(AttachmentModalContext);
    let routeWithContext;
    const currentAttachment = attachmentsContext.getCurrentAttachment<Screen>();
    if (currentAttachment) {
        routeWithContext = {
            ...route,
            params: {
                ...route.params,
                ...currentAttachment,
            },
        };
    } else {
        routeWithContext = route;
    }
    const props = {route: routeWithContext, navigation};

    if (isScreenProps(props, SCREENS.REPORT_ATTACHMENTS)) {
        return (
            <ReportAttachmentModalContent
                route={props.route}
                navigation={props.navigation}
            />
        );
    }

    if (isScreenProps(props, SCREENS.REPORT_ADD_ATTACHMENT)) {
        return (
            <ReportAddAttachmentModalContent
                route={props.route}
                navigation={props.navigation}
            />
        );
    }

    if (isScreenProps(props, SCREENS.TRANSACTION_RECEIPT, SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW, SCREENS.MONEY_REQUEST.ODOMETER_PREVIEW)) {
        return (
            <TransactionReceiptModalContent
                route={props.route}
                navigation={props.navigation}
            />
        );
    }

    if (isScreenProps(props, SCREENS.DYNAMIC_PROFILE_AVATAR)) {
        return (
            <ProfileAvatarModalContent
                route={props.route}
                navigation={props.navigation}
            />
        );
    }

    if (isScreenProps(props, SCREENS.WORKSPACE_AVATAR)) {
        return (
            <WorkspaceAvatarModalContent
                route={props.route}
                navigation={props.navigation}
            />
        );
    }

    if (isScreenProps(props, SCREENS.WORKSPACE_DOCUMENT)) {
        return (
            <WorkspaceDocumentModalContent
                route={props.route}
                navigation={props.navigation}
            />
        );
    }

    if (route.name === SCREENS.BILLING_RECEIPT) {
        return <BillingReceiptModalContent />;
    }

    if (isScreenProps(props, SCREENS.REPORT_AVATAR)) {
        return (
            <ReportAvatarModalContent
                route={props.route}
                navigation={props.navigation}
            />
        );
    }

    if (isScreenProps(props, SCREENS.SHARE.SHARE_DETAILS_ATTACHMENT)) {
        return (
            <ShareDetailsAttachmentModalContent
                route={props.route}
                navigation={props.navigation}
            />
        );
    }

    Log.warn('Unknown attachment modal screen. Make sure to add the new screen as a route to the AttachmentModalScreen component.', {route});

    return null;
}

export default AttachmentModalScreen;
