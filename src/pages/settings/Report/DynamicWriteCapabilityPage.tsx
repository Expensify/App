import SingleChoiceSavePage from '@components/SingleChoiceSavePage';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {updateWriteCapability as updateWriteCapabilityUtil} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';
import {canEditWriteCapability} from '@libs/ReportUtils';

import withReportOrNotFound from '@pages/inbox/report/withReportOrNotFound';
import type {WithReportOrNotFoundProps} from '@pages/inbox/report/withReportOrNotFound';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {WriteCapability} from '@src/types/onyx/Report';

import React from 'react';

type DynamicWriteCapabilityPageProps = WithReportOrNotFoundProps;

function DynamicWriteCapabilityPage({report, policy}: DynamicWriteCapabilityPageProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_SETTINGS_WRITE_CAPABILITY.path);
    const {translate} = useLocalize();
    const currentWriteCapability = report?.writeCapability ?? CONST.REPORT.WRITE_CAPABILITIES.ALL;

    const writeCapabilityOptions = Object.values(CONST.REPORT.WRITE_CAPABILITIES).map((value) => ({
        value,
        text: translate(`writeCapabilityPage.writeCapability.${value}`),
    }));
    const isReportArchived = useReportIsArchived(report.reportID);
    const isAbleToEdit = canEditWriteCapability(report, policy, isReportArchived);

    return (
        <SingleChoiceSavePage<WriteCapability>
            testID="WriteCapabilityPage"
            title={translate('writeCapabilityPage.label')}
            options={writeCapabilityOptions}
            current={currentWriteCapability}
            onSave={(writeCapability) => updateWriteCapabilityUtil(report, writeCapability)}
            goBack={() => Navigation.goBack(backPath)}
            shouldShowNotFound={!isAbleToEdit}
        />
    );
}

export default withReportOrNotFound()(DynamicWriteCapabilityPage);
