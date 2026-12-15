/**
 * The two commission doors (Adrian's pick 8): For your space and A piece for
 * you. Images are existing photographs: a spatial installation for the first,
 * Adrian in the creation process for the second. Replaced by C27 and C22 when
 * they arrive. The sublines stay until Adrian answers C32.
 */
export const DOORS = [
  {
    to: '/commission/spaces',
    title: 'For your space',
    line: 'For homes and spaces.',
    image: '72CAF335-30B9-412C-9FB7-6F92BA637FF8_lb9gzp',
    alt: 'Spatial installation by Adrian Rasmussen',
  },
  {
    to: '/commission/personal',
    title: 'A piece for you',
    line: 'For a piece of your own.',
    image: 'adriancreation_onklg1',
    alt: 'Adrian Rasmussen in the creation process',
  },
] as const;
