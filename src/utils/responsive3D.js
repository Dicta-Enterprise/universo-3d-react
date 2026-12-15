



export const BREAKPOINTS_3D = {
    mobile: 767,
    tablet: 1023,
};

export function getDeviceType3D(width = window.innerWidth) {
    if (width <= BREAKPOINTS_3D.mobile) return 'mobile';
    if (width <= BREAKPOINTS_3D.tablet) return 'tablet';
    return 'desktop';
}

export function getCharacterScale3D(scales, width = window.innerWidth) {
    const device = getDeviceType3D(width);
    return scales[device];
}
