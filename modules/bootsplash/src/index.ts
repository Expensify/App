import type BootSplashModule from './types';

const FADE_OUT_DURATION_MS = 250;

function resolveAfter(delay: number): Promise<void> {
    return new Promise<void>((resolve) => {
        setTimeout(resolve, delay);
    });
}

const BootSplash: BootSplashModule = {
    hide() {
        return document.fonts.ready.then(() => {
            const splash = document.getElementById('splash');
            if (splash) {
                splash.style.opacity = '0';
            }

            return resolveAfter(FADE_OUT_DURATION_MS).then(() => {
                if (!splash?.parentNode) {
                    return;
                }
                splash.parentNode.removeChild(splash);
            });
        });
    },
};

export default BootSplash;
