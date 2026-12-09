import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type SimulateWiseEventParams = {
    reportID: string;
    simulationEvent: ValueOf<typeof CONST.WISE.SIMULATION_EVENT>;
};

export default SimulateWiseEventParams;
