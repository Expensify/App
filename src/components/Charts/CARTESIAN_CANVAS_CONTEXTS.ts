import {LocaleContext} from '@components/LocaleContextProvider';

import ThemeContext from '@styles/theme/context/ThemeContext';

/**
 * The app contexts read by components drawn inside the line and bar chart canvases, such as the average line label.
 * victory-native renders a canvas with its own React renderer, so only the contexts passed to its `contexts` prop reach it.
 */
const CARTESIAN_CANVAS_CONTEXTS = [ThemeContext, LocaleContext];

export default CARTESIAN_CANVAS_CONTEXTS;
