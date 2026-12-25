import {openBankConnectionURLInWindow} from '@libs/actions/getCompanyCardBankConnection';

const WINDOW_WIDTH = 700;
const WINDOW_HEIGHT = 600;

const handleOpenBankConnectionFlow = (url: string) => {
    const screenWidth = window.screen.width;
    const screenHeight = window.screen.height;
    const left = (screenWidth - WINDOW_WIDTH) / 2;
    const top = (screenHeight - WINDOW_HEIGHT) / 2;
    const popupFeatures = `width=${WINDOW_WIDTH},height=${WINDOW_HEIGHT},left=${left},top=${top},scrollbars=yes,resizable=yes`;

    // The window opens blank right away, while the user's click still lets it past popup blockers, and goes to the bank once the token is current
    const bankWindow = window.open('', 'popupWindow', popupFeatures);
    openBankConnectionURLInWindow(bankWindow, url);
    return bankWindow;
};

export default handleOpenBankConnectionFlow;
