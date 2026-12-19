import {createContext} from 'react';

/**
 * Tells the stats inside a Home spend grid whether their columns are narrow, either on a phone or because the
 * section is squeezed on a wide screen, so a stat can shorten its label to fit.
 */
const SpendStatGridContext = createContext({hasNarrowColumns: false});

export default SpendStatGridContext;
