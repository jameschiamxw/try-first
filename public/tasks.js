// The one list behind the site. The homepage, filters and "try another task" all read from here.
// To add a task: build it in tasks/<id>/, put a 4:3 picture at art/<id>.jpg, add a line below. Set live: true when it can be played.
// Keep every card the same: name up to 23 letters, line up to 36, so each fits on one line at every screen size.
export const TASKS = [
  { id: 'brisket', name: 'Trim a beef brisket', group: 'Kitchen', minutes: 5, live: true, line: 'How thin is too thin? Aim for 6 mm.' },
  { id: 'fish', name: 'Gut a whole fish', group: 'Kitchen', minutes: 5, live: true, line: 'Slimy? Yes. Hard? You tell us.' },
  { id: 'rice', name: 'Cook jasmine rice', group: 'Kitchen', minutes: 3, live: true, line: 'Sure you know your water line?' },
  { id: 'phone', name: 'Fit a screen protector', group: 'Tech', minutes: 4, live: true, line: 'One speck of dust. Your move.' },
  { id: 'button', name: 'Sew on a button', group: 'Clothes', minutes: 3, live: true, line: 'The secret is a matchstick. Really.' },
  { id: 'zip', name: 'Fix a stuck zip', group: 'Clothes', minutes: 3, live: true, line: 'Got a pencil? You might be in luck.' },
  { id: 'wall', name: 'Patch a hole in a wall', group: 'Home repair', minutes: 5, live: true, line: 'Make it vanish. Leave no evidence.' },
  { id: 'knife', name: 'Sharpen a kitchen knife', group: 'Kitchen', minutes: 5, live: true, line: 'Can you hold 15 degrees? Prove it.' },
  { id: 'cork', name: 'Rescue a broken cork', group: 'Kitchen', minutes: 3, live: true, line: 'It snapped. The wine can be saved.' },
  { id: 'plant', name: 'Repot a houseplant', group: 'Outdoors', minutes: 4, live: true, line: "It's cramped in there. Help it out." },
  { id: 'frame', name: 'Hang a photo frame', group: 'Home repair', minutes: 4, live: true, line: 'No drill. Will it survive the night?' },
  { id: 'sink', name: 'Unclog a sink', group: 'Home repair', minutes: 4, live: true, line: "Something's down there. Plunge." },
];
