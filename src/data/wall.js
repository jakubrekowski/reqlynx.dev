/**
 * Naklejki na stronie głównej. Loga klientów są zawsze w SVG (public/clients).
 * bridge: biały pasek [x, y, szer., wys.] w ułamkach logo, łączy jego osobne części w jedną naklejkę.
 */
export const clients = [
  {
    name: 'RailOps', logo: '/clients/railops.svg', width: 600, ratio: 3.708, bridge: [0.1, 0.3, 0.3, 0.45],
    text: 'Heritage trains across borders. I built their website, ticket shop, train planner and live map.',
  },
  {
    name: 'Warszawski Fursuitwalk', logo: '/clients/wfw.svg', width: 390, ratio: 1.834,
    text: 'The annual parade in Warsaw. I designed and built the website, from the route you can walk to the badge maker.',
  },
  {
    name: 'Fuzzler', logo: '/clients/fuzzler.svg', width: 620, ratio: 4.02,
    text: 'A three-day convention. I built and designed the website.',
  },
  {
    name: 'Hotel Ameliówka', logo: '/clients/ameliowka.svg', width: 650, ratio: 4.071,
    text: 'Hotel and conference stage. I built their room and stage calendar.',
  },
  {
    name: 'VFP Communications', logo: '/clients/vfp.svg', width: 560, ratio: 3.273, bridge: [0.2, 0.62, 0.3, 0.3],
    text: 'I built Weź Zarezerwuj, their desk booking app.',
  },
  {
    name: 'Computerworld Poland', logo: '/clients/computerworld.svg', width: 680, ratio: 6.484,
    text: 'The work is internal, so it isn’t shown here.',
  },
];

/** id prowadzi do /projects/[id]. shape: round, ticket albo folder (wtedy tab to kolor zakładki). */
export const projects = [
  {
    id: 'railops-retail-studio', name: 'RailOps Retail Studio', win: 'Pick seat 16 in the real coach', shot: '/work/retail-seats.webp', shape: 'ticket',
    by: 'RailOps, 2026.', text: 'Ticket shop for steam trains. You pick your seat on a plan of the real coach, in the language and currency you think in.',
  },
  {
    id: 'fuzzler', name: 'Fuzzler', win: 'An archive you want to open', shot: '/work/fuzzler.webp', shape: 'folder', tab: '#ff8a3c',
    by: 'Fuzzler, 2026.', text: 'A three-day convention, before, during and after. Last season lives in a paper folder you can open.',
  },
  {
    id: 'notatype', name: 'Notatype', win: 'The sheet music answers back', shot: '/work/notatype.webp', shape: 'round',
    by: 'My own product, 2026.', text: 'Touch typing for the piano. A wrong key lands on the sheet as a red note, so your eyes never leave the page.',
  },
  {
    id: 'railops-corporate', name: 'railops.org', win: 'Editors publish without a developer', shot: '/work/railops.webp', shape: 'round',
    by: 'RailOps, 2025.', text: 'The foundation’s website: heritage rides, services for operators and trains live on a map.',
  },
  {
    id: 'wez-zarezerwuj', name: 'Weź Zarezerwuj', win: 'The office drawn wall by wall', shot: '/work/wez-zarezerwuj.webp', shape: 'round',
    by: 'VFP Communications, 2025.', text: 'Book a desk the way you book a cinema seat: on the floor plan, next to your team.',
  },
  {
    id: 'safe-fursuiting', name: 'Safe Fursuiting', win: 'One question decides: rest or 112', shot: '/work/safe-fursuiting.webp', shape: 'round',
    by: 'My own project, 2026.', text: 'First aid for people who overheat in a fursuit. In 12 languages, with posters to print.',
  },
];
