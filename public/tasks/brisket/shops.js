// The three shop slots. Edit this file to change who appears. Small and medium Singapore businesses only, no big chains.
// image: put the shop's own photo in img/shops/ (16:9, about 960 x 540) once they agree, then point to it here.
// paid: true shows a "Sponsored" label on that slot.
export const SHOPS_CHECKED = '31 Dec 2026';
export const SHOPS = [
  { name: 'East Side Butchers', image: 'img/shops/whole.jpg', alt: 'A whole raw brisket on a board', offer: 'Whole wagyu packer brisket, 6 to 6.5 kg. They will slice or dice it for you before delivery.', price: 'S$263', url: 'https://eastsidebutchers.com/product/wagyu-beef-whole-packer-brisket-mb4-5/', cta: 'See the brisket', paid: false },
  { name: 'Mandai Smoke Co.', image: 'img/shops/smoked.jpg', alt: 'A dark smoked brisket, partly sliced', offer: 'Smoked beef from the navel end of the brisket, delivered on weekends. Minimum order S$100.', price: 'S$70 for 500 g', url: 'https://www.mandaismokeco.com/order', cta: 'See the menu', paid: false },
  { name: 'Bacon King', image: 'img/shops/smoked.jpg', alt: 'A dark smoked brisket, partly sliced', offer: 'Skip the knife and the smoker. Smoked brisket, sliced thick and delivered chilled.', price: 'S$66 for about 300 g', url: 'https://baconking.sg/products/beef-brisket', cta: 'See the smoked brisket', paid: false },
];
