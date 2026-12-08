import useLocalize from '@hooks/useLocalize';

import type {LoadedInspector} from '@libs/XStateInspector/types';

import CONST from '@src/CONST';

import React, {use} from 'react';

import Button from './Button';
import TestToolRow from './TestToolRow';

type XStateInspectorTestToolRowProps = {
    ready: Promise<LoadedInspector | null>;
};

function XStateInspectorTestToolRow({ready}: XStateInspectorTestToolRowProps) {
    const {translate} = useLocalize();
    const inspector = use(ready);

    if (!inspector) {
        return null;
    }

    return (
        <TestToolRow title={translate('initialSettingsPage.troubleshoot.xstateInspector')}>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={inspector.start}
                sentryLabel={CONST.SENTRY_LABEL.TEST_TOOL_MENU.XSTATE_INSPECTOR}
            >
                <Button.Text>{translate('initialSettingsPage.troubleshoot.openXstateInspector')}</Button.Text>
            </Button>
        </TestToolRow>
    );
}

export default XStateInspectorTestToolRow;
