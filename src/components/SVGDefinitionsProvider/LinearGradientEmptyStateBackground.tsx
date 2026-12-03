import React from 'react';

type LinearGradientEmptyStateBackgroundProps = {
    isDarkTheme?: boolean;
};

/**
 * Global definitions for @assets/images/themeDependent/empty-state_background-fade
 */
function LinearGradientEmptyStateBackground({isDarkTheme}: LinearGradientEmptyStateBackgroundProps) {
    const stopColor1 = isDarkTheme ? '#0a2e25' : '#f2ede7';
    const stopColor2 = isDarkTheme ? '#061b09' : '#fcfbf9';
    return (
        <linearGradient
            id={`empty-state_background-fade-${isDarkTheme ? 'dark' : 'light'}_svg__a`}
            x1="1965.35"
            y1="46.02"
            x2="1965.35"
            y2="1178.98"
            gradientUnits="userSpaceOnUse"
        >
            <stop
                offset="0"
                stopColor={stopColor1}
            />
            <stop
                offset="1"
                stopColor={stopColor2}
            />
        </linearGradient>
    );
}

export default LinearGradientEmptyStateBackground;
