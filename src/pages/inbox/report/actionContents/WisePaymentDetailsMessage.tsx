import AnchorPressOverrideContext from '@components/HTMLEngineProvider/HTMLRenderers/AnchorPressOverrideContext';
import RenderHTML from '@components/RenderHTML';

import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import React from 'react';

type WisePaymentDetailsMessageProps = {
    /** The paid message, as HTML since the auto-paid variant links to the workspace rules */
    message: string;

    reportID: string;
};

/** The paid message of a Wise payment, followed by a link to its final amounts, fees and FX rate */
function WisePaymentDetailsMessage({message, reportID}: WisePaymentDetailsMessageProps) {
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {environmentURL} = useEnvironment();

    const detailsURL = `${environmentURL}/${ROUTES.REPORT_WITH_ID.getRoute(reportID)}/${DYNAMIC_ROUTES.PAYMENT_DETAILS.path}`;
    const detailsLink = `<a href="${detailsURL}">${translate('iou.viewDetails')}</a>`;

    // The details open on top of the screen showing the message, which may be the report or a Search pane
    const openPaymentDetails = () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PAYMENT_DETAILS.path));
    const getDetailsPressOverride = (href: string) => (href === detailsURL ? openPaymentDetails : undefined);

    return (
        <ReportActionItemBasicMessage>
            <AnchorPressOverrideContext.Provider value={getDetailsPressOverride}>
                <RenderHTML
                    html={`<comment><muted-text>${message} ${detailsLink}</muted-text></comment>`}
                    isSelectable={!canUseTouchScreen() || !shouldUseNarrowLayout}
                />
            </AnchorPressOverrideContext.Provider>
        </ReportActionItemBasicMessage>
    );
}

export default WisePaymentDetailsMessage;
