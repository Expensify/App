/**
 * A button of the Wise sandbox test tool card. It loads until the server answers, and no other simulation of the account can be asked for meanwhile.
 */
import Button from '@components/Button';

import useOnyx from '@hooks/useOnyx';

import {simulateWiseOnboardingEvent} from '@userActions/Wise';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ValueOf} from 'type-fest';

import React from 'react';

type WiseSandboxTestToolButtonProps = {
    bankAccountID: number;
    simulationEvent: ValueOf<typeof CONST.WISE.SIMULATION_ONBOARDING_EVENT>;
    sentryLabel: SentryLabel;
    children: string;
};

function WiseSandboxTestToolButton({bankAccountID, simulationEvent, sentryLabel, children}: WiseSandboxTestToolButtonProps) {
    const [pendingEvent] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {
        selector: (bankAccountList) => bankAccountList?.[bankAccountID]?.pendingWiseSimulation,
    });

    return (
        <Button
            size={CONST.BUTTON_SIZE.SMALL}
            sentryLabel={sentryLabel}
            isLoading={pendingEvent === simulationEvent}
            isDisabled={!!pendingEvent}
            onPress={() => simulateWiseOnboardingEvent(bankAccountID, simulationEvent)}
        >
            <Button.Text>{children}</Button.Text>
        </Button>
    );
}

export default WiseSandboxTestToolButton;
