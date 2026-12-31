# Try First
Practise real-life tasks in 3D, in the browser. "Try First" is a working name.

Static files and a small Node server, no build step. Run `npm start`, then open http://localhost:3000.
- `public/tasks.js`: the list of tasks. `public/tasks/<id>/`: one game each, with its shops in `shops.js`
- `public/shared/`: styles, fonts, sounds, Three.js and the result page
- `server.js` asks search engines not to list the site (`x-robots-tag`). Remove that when launching for real

Sources: fish model "Barramundi Fish" by Microsoft (Khronos glTF Sample Assets, CC0 1.0). Room light from @pmndrs/assets (CC0 1.0). Three.js, EXRLoader, fflate: MIT. Funnel fonts: SIL OFL.
