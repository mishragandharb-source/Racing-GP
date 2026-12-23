# Racing GP

[**Play Racing GP**](https://mishragandharb-source.github.io/Racing-GP/) · [Community feedback](https://github.com/mishragandharb-source/Racing-GP/discussions) · [Report a bug](https://github.com/mishragandharb-source/Racing-GP/issues)

Race a single-seater, a motorcycle or one of three SUVs on six circuits in your browser. Racing GP uses WebGL 2 with a Canvas fallback. It runs offline without an account or external assets.

## Play online

Open [Racing GP](https://mishragandharb-source.github.io/Racing-GP/) in a modern browser. No registration is required. Select **Feedback** in the main menu to join the discussion on GitHub. Sign in to GitHub to leave a comment or suggest a feature. Multiplayer is local pass-and-play.

## Play offline

1. On GitHub, select **Code → Download ZIP** and extract the archive. You can also clone this repository.
2. Open **public/index.html** from the extracted folder in Chrome, Edge or Brave. Keep the files in **public** together.
3. Choose **Grand Prix**, select your vehicle and circuit, then press **Start event**.

For a single-file copy, run `node build.js` from the project directory with Node.js installed. This creates **Racing-gp.html**, which you can open on its own.

**Driving** Hold W through the lights to launch. Steer with A and D and brake with Space or S. Holding Space overrides W and boost. Keep holding W and release Space to accelerate again.

## Choose a vehicle

Open **Vehicle** on the main menu. Use the arrows or the dropdown in the Garage, choose a team or custom colour and select **Done**. You can also use **Vehicle** in Grand Prix, Time Trial or the local two-driver event. The default circuit is Buddh International Circuit. All five vehicles can drive all six tracks.

| Vehicle | In-game handling |
| --- | --- |
| F1 car | High downforce, electric boost and energy recovery |
| MotoGP bike | Lean into turns with motorcycle-specific brakes and gearing |
| Hyundai Creta | Front-wheel drive and quick turn-in |
| Toyota Fortuner | Rear-wheel drive, longer wheelbase and heavier braking feel |
| Mahindra Thar | Short-wheelbase three-door hardtop with four-wheel drive and more body roll |

The three SUVs use original models and approximate handling tuned for the game. Each has its own collision dimensions, gearing, braking points and lap records. AI drivers race the same model in different colours. Press **C** twice from chase view to try the dashboard. Electric boost is available only in the F1 car.

## Driver controls

- **Grip assist** catches slides while you steer. Select **Manual** for no slide correction. For a guided lap choose **Follow line** and set **Automatic braking** to **Balanced**.
- **Automatic braking** starts off. Late, Balanced and Early change when the game slows you for a corner. ABS and traction control start on.
- **Quick** is the default brake response. **Progressive** keeps the previous braking distances. **Brake easing** reduces key or touch pressure as steering increases. It leaves analogue triggers alone.
- Change **Key response** and **Stick response** separately. A higher value makes the control more responsive. Key response defaults to 7. Short taps are captured between frames. When the left and right keys overlap, the newest press takes priority until released. Use **Esc** and **Settings** mid-race to try changes without restarting. **Reset handling** restores the default controls.

## Play

- Grand Prix supports 1–10 laps and 0–15 AI opponents with four difficulty levels.
- Time trial is a single timed lap with an optional personal-best ghost. T restarts with a rolling start. Grid starts and rolling starts share the same local board.
- Multiplayer is a two-driver, pass-and-play lap challenge. Both drivers use the same device and settings.
- Eight fictional teams offer a choice of colours. The motorcycle handling is an arcade approximation.
- The best five valid laps per vehicle and circuit are stored in this browser. Recovery or exceeding the track limits invalidates a lap. The fastest lap supplies the ghost. Last-lap replay shows the player's trajectory only.
- Records are local to the browser and file or site origin. Opening the portable copy from a different location, changing browser, clearing site data or leaving guest mode may reset them.

| Input | Action |
| --- | --- |
| W or Up | Throttle |
| Shift with throttle | Hold for F1 electric boost. Gamepad RB or touchscreen ERS also work. |
| Space | Brake only, including while reversing. Overrides throttle and boost. |
| S or Down | Hold to stop. Release, then hold again for reverse |
| A and D or Left and Right | Steer |
| R | Recover on track |
| T | Restart time-trial lap at speed |
| C | Cycle chase, high and onboard cameras |
| Q | Hold for rear view |
| N or B | Toggle map or hold for larger map |
| L or M | Toggle racing line or engine sound |
| Esc | Pause, resume or go back |

Touch buttons cover steering, throttle and braking. Standard gamepad support covers the left stick and triggers. Physical phone and controller testing is still pending.

## Circuit notes

The default is Buddh International Circuit, Greater Noida. The other five are Monza, Circuit Gilles Villeneuve in Montréal, Silverstone, Bahrain and Spa-Francorchamps. The game uses hand-placed control points on closed curves, scaled to nominal lap distances. Layouts, trackside scenery, physics, corner radii and equal-distance timing sectors are approximate. Approximate elevation profiles affect acceleration and braking on hills. The vehicle and tyre settings are tuned for this game without measured telemetry. Real circuit facilities, sponsors, team logos and official liveries are not reproduced.

Reference material included the [FIA circuit guide](https://www.fia.com/sites/default/files/l10_04_circuits_2015.pdf), the [Indian GP lap length](https://www.racefans.net/f1-information/going-to-a-race/buddh-international-circuit-track-information/) and public circuit guides for [Spa](https://oversteer48.com/spa-francorchamps-track-layout/) and [Bahrain](https://oversteer48.com/bahrain-f1-track-layout/). The reference game's public tutorial, event flow, HUD and published controls informed the feature selection. All game code, vehicle illustrations and scenery are independently authored.

## Maintaining the project

- Edit the files in **public**. Open **public/index.html** directly to review the source version.
- With Node.js available, run **node --test** from this directory for the simulation and UI state tests. These cover collisions, races on every track with each vehicle, 3D mesh integrity and UI flow with a mock drawing context.
- Run **node build.js** after changes to refresh the standalone file and the root **index.html** for GitHub Pages. No package installation is necessary.
- An optional loopback-only preview server is included. Run **node server.js** and visit http://127.0.0.1:4173/ if local connections are allowed.
- GitHub Pages serves the root **index.html** and loads assets from **public**. A separate static host can serve the contents of **public** directly. No build step, API keys or external services are required.

## F1 race physics

The energy panel below your position shows battery charge and the current mode. DEPLOY is normal automatic use. BOOST requests extra power, subject to available energy, speed and tyre grip. REGEN shows energy recovered from lifting or braking. The car starts each event at 82 percent charge and keeps its battery level between laps. The motorcycle uses its existing drivetrain.

STRAIGHT mode reduces drag and downforce on suitable straights. CORNER mode restores downforce as you brake or turn. The slipstream reduces drag most when directly behind another car. Following closely through fast bends costs grip. Automatic braking now accounts for slower traffic as well as corners. The F1 car defaults to rear-wheel drive. AWD remains an optional grip aid.

## Braking and steering

Brake pressure rises progressively. Air resistance increases with the square of speed and continues during braking. Rolling resistance, engine braking and slopes also affect stopping distance. Forward load transfer changes the available grip at each axle. Steering and braking share that grip. Reducing brake pressure as you steer lets the tyres turn more sharply. ABS limits lockup. At high speed the steering angle is reduced. The suggested line uses separate braking distances for each class and setup.

## Rendering and contact

The WebGL 2 renderer includes contoured bodywork, rolling wheels, steering geometry, track elevation, sun and contact shadows, reflective materials, crowd banks, procedural foliage, brake markers, overhead signage and circuit-specific skylines. Canvas 2D is the fallback. It shows a simpler, flat track without real-time directional shadows.

- **Auto** adapts image resolution and shadow quality based on recent frame times.
- **High** uses up to 1920 by 1080 internal pixels with a 2048-square shadow map.
- **Performance** lowers resolution and draw distance, retaining contact shadows and skipping the directional shadow pass.
- **Esc** shows the renderer, internal resolution and the latest frame rate sample after at least 0.75 seconds of racing. This counts presentation callbacks, not physics ticks.
- **C** switches between chase, high and onboard cameras. Onboard displays gear, speed, shift lights, RPM, throttle and brake inputs on the vehicle itself.

The simulation steps at 120 Hz. Frames interpolate between ticks. Contact uses heading-dependent bounds, a correction for the inside of bends, iterative separation and impulse transfer for cars and bikes. The optional translucent personal-best ghost has no physical contact. There is no damage simulation.

## Remaining scope

Story and Career are menu labels only. Online rooms, accounts, cloud leaderboards, full-field replay, realistic tyre and suspension simulation, wheel calibration and surveyed elevation data are out of scope for this review build. There is no affiliation with any racing series or circuit.
