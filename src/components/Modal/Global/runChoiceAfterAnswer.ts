import type {ModalStateChangePayload} from './ModalContext';

/**
 * Opens a modal and runs the choice it saved, once, after the modal has been answered.
 * The choice must not run from the modal's hide callback, because an account change also hides the modal, and Android can report the hide twice.
 */
async function runChoiceAfterAnswer(openModal: (saveChoice: (runChoice: () => void) => void) => Promise<ModalStateChangePayload>): Promise<ModalStateChangePayload> {
    const choice: {run?: () => void} = {};
    const answer = await openModal((runChoice) => {
        choice.run = runChoice;
    });
    choice.run?.();
    return answer;
}

export default runChoiceAfterAnswer;
