/** This context tells the screens of a bottom tab whether the tab is the selected one. A tab that is not selected stays mounted but cannot be seen. */
import {createContext} from 'react';

/** Screens outside the bottom tabs are never hidden behind another tab, so they count as being in the selected one. */
const SelectedTabContext = createContext(true);

export default SelectedTabContext;
