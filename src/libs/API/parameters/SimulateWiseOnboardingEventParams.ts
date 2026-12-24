import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type SimulateWiseOnboardingEventParams = {
    bankAccountID: number;
    simulationEvent: ValueOf<typeof CONST.WISE.SIMULATION_ONBOARDING_EVENT>;
};

export default SimulateWiseOnboardingEventParams;
