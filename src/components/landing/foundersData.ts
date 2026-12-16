// The founders: general information only, to introduce them. No employers, titles or dates; no contact details ever.
// portrait: a picture of the founder, dropped in public/images/landing/ (a dark or plain background; the page fades its
// edges into the scene). Until the file exists the chapter shows without one.

export const founders = [
  {
    key: 'ronald',
    name: 'Ronald Martin',
    role: 'Co-founder',
    image: '/images/landing/founder-ronald.webp',
    alt: 'Aerial photo of hangars by Fresno Yosemite International Airport',
    portrait: '/images/landing/portrait-ronald.webp',
    story:
      'Ronald has spent his career running operations in the Central Valley: crews, equipment and the everyday business of keeping work moving. He knows how local businesses find each other, and how much of it still happens by word of mouth.',
    linkedin: 'https://www.linkedin.com/in/ronald-martin-420592176/',
  },
  {
    key: 'carlos',
    name: 'Carlos Martin',
    role: 'Co-founder',
    image: '/images/landing/founder-carlos.webp',
    alt: 'Aerial photo of a canal in Fresno County',
    portrait: '/images/landing/portrait-carlos.webp',
    story:
      'Carlos brings a background in software, websites and apps to Cultiva. He knows how the right tools fit into a working day, and he keeps Cultiva clear, quick and easy to put to work.',
    linkedin: 'https://www.linkedin.com/in/carlos-m-050876314/',
  },
]

export type Founder = (typeof founders)[number]
