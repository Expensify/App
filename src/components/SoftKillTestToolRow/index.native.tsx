import Button from '@components/Button';
import TestToolRow from '@components/TestToolRow';

import useLocalize from '@hooks/useLocalize';

import NativeModules from '@libs/NativeModules';

import CONST from '@src/CONST';

export default function SoftKillTestToolRow() {
    const {translate} = useLocalize();

    return (
        <TestToolRow title={translate('initialSettingsPage.troubleshoot.softKillTheApp')}>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.TEST_TOOL_MENU.SOFT_KILL_APP}
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={() => NativeModules.TestToolsBridge.softKillApp()}
            >
                <Button.Text>{translate('initialSettingsPage.troubleshoot.kill')}</Button.Text>
            </Button>
        </TestToolRow>
    );
}
