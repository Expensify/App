import CONST from '@src/CONST';

import {Str} from 'expensify-common';

/** Only Expensify and Applause testers can make the Wise sandbox act, which the server also enforces */
function isWiseSimulationTester(login: string | undefined): boolean {
    return CONST.WISE.SIMULATION_TESTER_DOMAINS.includes(Str.extractEmailDomain(login ?? '').toLowerCase());
}

export default isWiseSimulationTester;
