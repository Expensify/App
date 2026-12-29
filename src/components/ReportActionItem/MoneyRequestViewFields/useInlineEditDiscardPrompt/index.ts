import type UseInlineEditDiscardPrompt from './types';

/**
 * On web a press on the back button or the overlay takes focus before it leaves the expense, so the input's blur has
 * saved the edit by then and there is nothing to ask about. Only the native apps prompt.
 */
const useInlineEditDiscardPrompt: UseInlineEditDiscardPrompt = () => ({shouldKeepEditOnBlur: () => false});

export default useInlineEditDiscardPrompt;
