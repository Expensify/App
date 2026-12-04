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

type RouteType<Screen extends AttachmentModalScreenType> = AttachmentModalScreenProps<Screen>['route'];
type NavigationType<Screen extends AttachmentModalScreenType> = AttachmentModalScreenProps<Screen>['navigation'];

/**
 * The receipt and odometer previews reuse the transaction receipt content. Their params fit the TRANSACTION_RECEIPT params,
 * and TransactionReceiptModalContent never reads the route name.
 */
function TransactionPreviewModalContent<Screen extends AttachmentModalScreenType>({route, navigation}: AttachmentModalScreenProps<Screen>) {
    // TransactionReceiptModalContent is typed for TRANSACTION_RECEIPT only, and a navigation prop type can't be widened to other route names.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const receiptRoute = route as RouteType<typeof SCREENS.TRANSACTION_RECEIPT>;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const receiptNavigation = navigation as NavigationType<typeof SCREENS.TRANSACTION_RECEIPT>;
    return (
        <TransactionReceiptModalContent
            route={receiptRoute}
            navigation={receiptNavigation}
        />
    );
}

/**
 * Every attachment modal screen with the content that renders it. Each entry gets the route and navigation props of its own screen.
 */
const ATTACHMENT_MODAL_CONTENT: {[Screen in AttachmentModalScreenType]: React.FC<AttachmentModalScreenProps<Screen>>} = {
    [SCREENS.REPORT_ATTACHMENTS]: ReportAttachmentModalContent,
    [SCREENS.REPORT_ADD_ATTACHMENT]: ReportAddAttachmentModalContent,
    [SCREENS.TRANSACTION_RECEIPT]: TransactionReceiptModalContent,
    [SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW]: TransactionPreviewModalContent,
    [SCREENS.MONEY_REQUEST.ODOMETER_PREVIEW]: TransactionPreviewModalContent,
    [SCREENS.DYNAMIC_PROFILE_AVATAR]: ProfileAvatarModalContent,
    [SCREENS.WORKSPACE_AVATAR]: WorkspaceAvatarModalContent,
    [SCREENS.WORKSPACE_DOCUMENT]: WorkspaceDocumentModalContent,
    [SCREENS.BILLING_RECEIPT]: BillingReceiptModalContent,
    [SCREENS.REPORT_AVATAR]: ReportAvatarModalContent,
    [SCREENS.SHARE.SHARE_DETAILS_ATTACHMENT]: ShareDetailsAttachmentModalContent,
};

/**
 * The attachment modal screen can take various different shapes. This is the main screen component that receives the route and
 * navigation props from the parent screen and renders the correct modal content based on the route.
 */
function AttachmentModalScreen<Screen extends AttachmentModalScreenType>({route, navigation}: AttachmentModalScreenProps<Screen>) {
    const attachmentsContext = useContext(AttachmentModalContext);
    let routeWithContext: RouteType<Screen>;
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

    // route.name has the type Extract<Screen, string>. A key of type Screen keeps the content component tied to this screen's props.
    const screenName: Screen = route.name;
    const Content: React.FC<AttachmentModalScreenProps<Screen>> = ATTACHMENT_MODAL_CONTENT[screenName];

    return (
        <Content
            route={routeWithContext}
            navigation={navigation}
        />
    );
}

export default AttachmentModalScreen;
