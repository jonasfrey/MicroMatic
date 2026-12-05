# Changelog

What changed in the app, newest first. Before 2026-10-25 the entries are taken
from commit messages; commits titled only "updates" are not listed (see `git log`).

## 2026-12-05

**The camera changes its resolution again, and a new camera starts with its largest size**
- In the window Camera a resolution or a frame rate that was picked did nothing, and no error said so: the image stayed as it was, and that size was saved as the choice. Chrome leaves the size out when the constraints of the camera hold an exposure or white balance value, and the app sets these values at every start. The size now goes to the camera alone; the exposure and white balance values follow it.
- A camera without a saved resolution starts with its largest sensor size: the largest one v4l2 lists, else the maximum the browser reports. Chrome opens a camera with 640 × 480 when a second request for it runs at the same moment, as the one that reads the list of the cameras can. That start size is not saved: saved is only a resolution that was picked in the window Camera.

## 2026-12-04

**A browser without GPU says so** (draft, not drawn)
- The image filter, the exposure markers and the flat-field correction of the live image are drawn with WebGL. In a browser without WebGL the raw image showed while the buttons said "on", and one small line in the window Camera said why. Chrome is in that state after its GPU process has crashed three times, until it is started again.
- It is an error at the top of the screen now, and a line in the windows Camera and Flat field for as long as it lasts: "GPU not available" when the browser gives the page no WebGL, "GPU context lost" when it takes WebGL away while the page runs.
- A context that the browser gives back is used again: the line goes and the live image is drawn as before. Until then the raw image shows.
- Stored images are flat-field corrected without WebGL, as they were.

## 2026-11-30

**Training: curves epoch by epoch, and "stop early"** (draft, not drawn; needs MicroMatic Server with `feature/train_curve_early_stop`)
- User test 3: a plot per epoch was asked for, to see whether a model overfits. The tab Training draws a training as curves over its epochs: the loss on the images the model learns from (training) and on the ones it does not (validation) in one chart, the validation in a chart of its own. Where the training loss keeps falling while the validation loss rises, the model learns its images by heart.
- The head of a chart says the values of the epoch finished last. The cursor on the chart, or the arrow keys while it has the keyboard, choose another epoch. The curves stay when the training has ended, until the next one starts. YOLOX has its training loss only: it is not validated while it trains.
- "stop early" next to the epochs: the training ends before its last epoch once the validation has not got better for 10 epochs, and keeps the best model up to there. The number is a setting of the data server. It is off unless it is set: with few images the validation often stays at 0 for the first epochs, and the training would end too early. Not for YOLOX. The line above "train" says when a training stopped early.

**The arrow keys jog X and Y**
- User test 3: moving the motors with the arrow keys was asked for. The arrow keys move X and Y like A D and W S; the focus stays on Q and E. The keys in the top bar show the kind that was pressed last, the letters or the arrows (draft, as the keys in the top bar are).
- An arrow key that something on the screen uses itself moves no motor: an open list of a smart select, the handle that orders the classes, a strip of tabs.
- A keymap that was stored before gains the arrow keys where the keys of X and Y were not changed and no other action uses the arrow key. A keymap is stored as version 2 from now on.

**Every class says how many boxes it has** (draft, not drawn)
- User test 3: a number per class was asked for, to see how many annotations there are. The row of a class shows, at the right of its name, how many boxes the class has on the images of the dataset. A box counts as soon as it is drawn.

**A stored image is left with "done"** (draft: the drawing has ×)
- User test 3: with × in the corner of the frame of a stored image it was not clear that the boxes are saved. The head of the frame now ends with "done" and a check mark; its tooltip says that the boxes are saved. "done" brings the live image back, as × did.

**The format of an export is chosen next to "export"** (draft, not drawn)
- User test 3: in the tab Dataset "export" was clicked in place of "capture". Both were a wide button at the same place of their tab. "export" now shares its row with a list of the export formats; YOLO is the only one so far.

## 2026-11-29

**The app server answers this computer only**
- Port 8000 was open to the whole network: any computer in it could load the application and use its websocket. The app server now listens on `127.0.0.1` alone, as the data server always did. The address in the browser stays `http://localhost:8000`.

**One page at a time** (draft, not drawn)
- A page that is opened while the application runs already, in another tab or in another browser, does not start: it says so over the whole page, with "reload" for when the other one is closed. The camera and the serial port of the microscope serve one page only.
- The app server knows the pages that run the application (`page_running.module.js`); it has to be started again for this.

**Training: the model that is fine-tuned, installed by "train"** (needs MicroMatic Server with `feature/train_installs_model`)
- The tab Training names the model that is fine-tuned, as `RF-DETR-Nano`: a name with the dataset in it looked like a model that exists already. The trained model is still named after both (`RF-DETR-Nano-dinoflagellates1`) and appears under that name in the tab Inference.
- A model that is not installed can be trained all the same: "train" installs it first. Meanwhile the bar says "installing" and the window shows what the installation writes (draft). A click on the bar cancels it.
- A training that fails says why in the window, above "train", until the next one starts: an installation that failed with what pip said.

**ML Training in tabs** (drawing `docs/features/hgc_ui/overlay_windows/ml_training/2026-11-29-pda_ui_mockup_ml_training_v2_jonas_frey.jpg`; needs MicroMatic Server with `feature/ml_training_tabs`)
- The window has four tabs, one for each step of the work: Dataset, Annotation, Training, Inference. The tab Dataset says below its title which dataset is chosen. The window opens with the tab shown last.
- **Dataset**: the dataset, its classes, and "export", which says how large the download will be.
- **Annotation**: the image captured last with the number of images, the classes, the focus layers and "capture".
- **Training**: the model that is going to be trained, the epochs and "train". The model is chosen among the base models; a model that is trained already cannot be chosen here. While a training runs four numbers show how it goes: epoch, iterations per second, loss and validation. "train" fills up as a progress bar and says the percentage; a click on it cancels the training after a question.
- "train" asks first when the dataset has fewer than 20 images: a model trained with fewer is rarely a good one.
- **Inference** (draft, not drawn yet): a trained model is chosen, applied to the image with "detect objects", and deleted. A model can no longer be renamed, and a model file can no longer be uploaded.

**Boxes are drawn on the stored image** (drawing `docs/features/hgc_ui/overlay_windows/ml_training/2026-11-29-pda_ui_ml_training_captured_image_jonas_frey.jpg`)
- "capture" stores the camera image and opens it. Boxes are drawn on a stored image only, never on the live image: X and Y are no longer locked, and the question before the field of view is left is gone.
- A stored image cannot be taken for the live image: it has a frame of its own that lies on the darkened live image. Its head says the name of the image (as in an export), the date and its place among the images of the dataset (`< 1/60 >`); × brings the live image back. At the right all images of the dataset with their boxes: a click opens an image, the trash deletes it. The window "Images" is gone.
- The head also says how many boxes the image has and whether they are saved (draft).
- An image counts as soon as it is taken, for export and training: there is no "done" to set. Whoever leaves an image for the first time without a box is asked "Do you really want this image without annotations?": "annotate" goes back to it, "keep" keeps it as an example without objects.

**Focus layers** replace the focus points
- Two numbers instead of points set one by one: how many layers, and the motor steps between two of them. "capture" takes one image at each layer, around the focus as it stands: the focus set by hand is always one of the layers. "preview" lets the focus motor stay a moment on each layer and stores nothing; the live image stays bright meanwhile, the message lies at its lower edge.
- The images of such a capture form a focus group; the one taken where the focus stood opens. A new box is created on every image of the group, a change or a removal stays with the image shown: each image can be finished by itself.
- Draft: the head of a stored image says its place in the group (`focus 2/3`), and two buttons jump from capture to capture.

**Top bar: microscope, objective and slide** (drawing `docs/features/hgc_ui/overlay_windows/general/2026-11-29-pda_ui_topbar_jonas_frey.jpg`)
- Microscope, objective and slide are in the middle of the top bar, each a smart select, at all times and also without login: they are the hardware, general settings. The fields for microscope and objective in the window ML Training are gone.
- An objective belongs to one microscope: the objective shows the objectives of the chosen microscope and cannot be opened before a microscope is chosen. Another microscope comes without an objective; deleting a microscope deletes its objectives.
- Both lists are settings of the workstation (`o_microscope_config`, `webserved_dir/microscope.module.js`). What the two old fields held becomes the first entry of each list.
- µm per px and px per step are no longer shown in the top bar. An image is still stored with them as far as they are measured.
- The logo stands at the left end of the top bar; who is logged in and the logout at the right end, after search.

**Smart select v2** (drawing `docs/features/hgc_ui/input_elements/smart_select/2026-11-29-pda_ui_smart_select_v2_jonas_frey.jpg`)
- One button with pictogram and value opens a popup. The three buttons edit, list and new beside the value are gone: too many pictograms that confused.
- The popup does everything: at the top the row for a new object with "+", below it all objects with thumbnail or pictogram, value, edit and delete. A click on a row chooses the object and closes the popup.
- Edit turns the value into a field in its row and the pencil into a check mark that stores it; Esc keeps the old value. An object of more than one field shows its fields in the popup instead.
- For microscope, objective, slide, dataset and model. The model says in the row at the top that "+" uploads a .pt file.

**Error messages at the top**
- Error messages appear at the top of the screen in the middle, above every window and the login screen, on a red background. Before, they appeared at the bottom right, below the login screen. The other messages stay at the bottom right.
- The error of the action search and of the keymap editor is at the same place.
- A message that has expired leaves its place to the next one.

**Login screen** (drawing `docs/features/hgc_ui/overlay_windows/login/`; needs MicroMatic Server with `feature/login_password`)
- At every start without a session a login screen appears, on its own background without the app behind it: logo and name, username, password, the EULA to accept and "Login"; at the bottom the version and "skip". The password is filled in: in the alpha test every account has `test1234`.
- The data server knows the accounts and their organisation (`a_s_account` in its `config.module.js`): `jonas_frey`, `katja_habegger`, `manuel_franzini` and `petra_zahajska` in `alpha_testers`. Another name or a wrong password is refused with an error message, the login screen stays.
- "EULA" opens the End User License Agreement in a panel beside the login, × closes it. Its text (`webserved_dir/eula.module.js`) is a draft, not checked by a lawyer.
- "skip" uses MicroMatic without the ML features until the next start. The window ML Training then shows only a button "Login" that brings the login screen back.
- The top bar shows who is logged in as a pictogram, organisation and name in its tooltip, and the logout button; logging out brings back the login screen. The fields for organisation and name and the list of accounts in the top bar are gone.
- New pictogram `lock` (draft, after the lock of the drawing).

**Window icons without colour**
- The icon in the head of a window, and of the docked ML Training window, has the colour of the title instead of the colour of an axis: a coloured one distracts.

**About in All tools**
- About moved from the first entry to the bottom right corner of All tools, after the other groups: it matters least.

**Tooltip delay**
- Under the mouse a tooltip appears after 333 ms, so passing over buttons stays quiet; moving away before cancels it. Keyboard focus still shows it at once.

**Icon of the MicroMatic entry**
- The entry in the application menu and on the desktop shows the logo of MicroMatic in the colours of the visual identity instead of the old Lux mark. `deno task install` makes it from `webserved_dir/visual_identity/` (`launcher/icon_micromatic.svg`, not in git) and makes it again when the logo or the colours have changed; `launcher/icon_lux.svg` is gone.

## 2026-11-28

**About and Credits** (drawing `docs/features/hgc_ui/overlay_windows/about/`)
- **About** is the first entry of All tools: the logo and name of MicroMatic, its version, links to help, to report an issue and to the privacy policy (not written yet), and the copyright and licence. Its tooltip on the version names branch and commit, and the version of MicroMatic Server.
- "open source software" opens **Credits**: every component MicroMatic and MicroMatic Server use, with a link to it; "license" opens what it is used for and its licence, linked to its full text where spdx.org has it. The rows come from the tables of both `THIRD-PARTY-NOTICES.md`, which now also name the web APIs of the browser, V4L2 (`v4l2-ctl`) and esptool-js in a table.
- The version is the last git tag (SemVer, `docs/versioning_mgc.md`): `0.2.0`, or `0.2.0-3-g4548d3c` three commits after it, `-dirty` with changes not committed. Tags `0.1.0` and `0.2.0` mark the versions of the user tests of 2026-11-19 and 2026-11-26.

**Visual identity and loading screen** (`webserved_dir/visual_identity/readme_mgc.md`)
- While the app starts, a loading screen shows the logo of MicroMatic drawing itself, with isolines travelling outwards; it fades out once the app is there, a click ends it at once. Draft, no hand drawing yet.
- The visual identity of Lux and MicroMatic now lives in this repository: `visual_identity.json` holds palette, type, roles of the UI, the colours of the axes and signals and the settings of the logo animation; `deno task visual_identity` opens the page that edits it (moved here from the diploma workspace).
- The whole UI takes its colours, fonts and corner radius from it: IBM Plex Sans and IBM Plex Mono instead of Space Grotesk and JetBrains Mono, the greys of the visual identity, one corner radius. The colours of X, Y, Z, warning and danger stay as they were, now editable there.
- The isolines of the logo animation are thicker and shaded; width, gap and shade are set in the visual identity.
- The tab of the browser says MicroMatic.

**Live image zoom** (notes: `docs/features/hgc_diplomarbeit/hgc_image_zoom/notes_mgc.md`)
- Mouse wheel on the live image zooms at the cursor, at any time. While zoomed, drag the image to pan (middle drag also works while a tool uses the left button).
- An overview in the bottom-right corner shows the whole frame and frames the zoomed part; click or drag in it to move there. Its button zooms back to the whole image.
- ML Training: the boxes follow the zoom, and a box drawn while zoomed lies where it was drawn. The left button stays with the boxes, the wheel zooms, the middle button pans. A stored image opened from the image list zooms the same way. The zoomed image stays beside the docked window and below the top bar.
- Size, motion detection and exposure markers follow the zoom; the Size ruler stays on screen.
- The **Digital zoom** window (Ctrl + drag a region, magnified in a separate window) is removed.
- Time-lapse **crop to the zoomed view** replaces "crop to the zoom region": it saves the part of the image you are zoomed into, fixed when the recording starts.
- Written for Open Microscope Motorization on 2026-11-16 and taken over from there.

**Data server: a program of its own, MicroMatic Server**
- The data server of the ML Training window left this repository. It is MicroMatic Server, a separate proprietary program in a checkout of its own; the window talks to it over HTTP as before.
- `deno task launch` and the `MicroMatic` entry start it from `../MicroMatic_Server` (another folder: `MICROMATIC_S_PATH__SERVER`, or `--server-root`) and run its `deno task install` first. Without it they start the application alone and say so. `deno task install` runs its installer the same way, or skips it (`micromatic_server.module.js`).
- The tasks `dataserver` and `install_ml` are gone; `test_dataserver` is now `test_ml` with the tests of the window only. The ML Training window test takes the data server from the server checkout and is ignored without one.
- YOLO11n (Ultralytics, AGPL-3.0) is no longer offered; the default base model is RF-DETR Nano.
- `dataserver/data/`, `dataserver/log/` and `venv_yolo/` stay git-ignored until they are moved to MicroMatic Server.

## 2026-11-26

**Detection libraries: a python that is new enough**
- `./venv_yolo` is created with the first `python3` of the PATH that is new enough for the detection libraries (`a_n_version__python__min` in `dataserver/install_ml.js`). Before, it was created with the first `python3` of the PATH whatever its version: with an older Anaconda in front of the python of the system only Ultralytics could be installed, and YOLOX and RF-DETR stayed "not installed".
- An environment built on a python that is too old is built again by the next `deno task start`; `deno task doctor` names it.

**Login: predefined accounts**
- In front of the login fields a list offers the accounts of the people who test the application: organisation `alpha_testers` with `jonas_frey`, `katja_habegger`, `manuel_franzini` and `petra_zahajska`. Choosing one logs it in. The list is `A_O_ORGANISATION__PREDEFINED` in `webserved_dir/o_ml.module.js`; organisation and person are created by their first login. Draft, not in a drawing yet.

## 2026-11-23

**ML Training: the model that is fine-tuned**
- The model row says exactly what "train" fine-tunes: a list to choose the base model, and under it the pretrained weights, their publisher, what they were trained on, the size of the network, the image size and the library with its installed version. The status of a training and the list of models name the base model too.
- New base models next to YOLO11n: YOLOX-S (Megvii) and RF-DETR Nano, Small and Medium (Roboflow). Their libraries are installed into `./venv_yolo`; until then they are listed as "not installed" and cannot be trained.
- The detection libraries install themselves: `deno task start`, `deno task install` and the `MicroMatic` entry of the desktop install what is missing, `deno task doctor` reports it. With everything in place the check takes a fraction of a second. `deno task install_ml` (before: `install_yolo`) is the step on its own; `deno task install --skip-ml` leaves it out.
- Data server: `GET /api/model_base`, `s_name__model_base` in the train request, the job and the model (see `dataserver/readme_mgc.md`).
- YOLOX-S and RF-DETR train on small copies of the images, written once per training: a 3840×2160 PNG decoded in full for every step kept the graphics card waiting. RF-DETR Nano, 50 epochs on 79 images: 5 min instead of 10. The working folder of an RF-DETR training no longer grows by half a GB every 10 epochs.

## 2026-11-14

**AI tools moved to branch `_experimental_ki_tools`**
- Removed from main: Cell pose window (Cellpose), Train model window (annotation, training data capture, SAM masks, YOLO training/inference), their server routes, workers, tests and feature notes.
- `deno task install` no longer sets up `venv_cellpose`; `--skip-cellpose`, `--cpu` and `deno task install-yolo` are gone. Existing `venv_cellpose/`, `venv_yolo/`, `training_data/` folders stay on disk and stay git-ignored.
- AI-based stitching (LightGlue, LoFTR) is unchanged.

## 2026-11-10

**Auto move**
- Rectangle loop can show drift: with **Overlay** above 0, a snapshot is taken with the stage at rest at the start and after every cycle, and the average of all snapshots lies half transparent over the live image. A stage that returns exactly gives a sharp overlay, a drifting one a trail of ghost copies. The slider sets the transparency, the bin removes the snapshots; they are kept in memory only.
- Rectangle only: the circle never stops at a fixed point while it loops, so it takes no snapshots.

**Camera**
- The Camera and Image Filter windows are one **Camera** window: camera settings on top, then the live histogram, exposure markers and image filter. Tools lists it once, as Camera.
- Resolution lists the real sensor sizes of the connected camera (read on the server with `v4l2-ctl`, see readme) instead of a fixed list, and always shows the size the camera is delivering. Choosing one switches the sensor itself; the browser may no longer keep another size and scale it. Without `v4l2-ctl` the old fixed list is offered.
- New **ISO** slider (the camera's gain). The browser cannot reach it, so it is set on the server with `v4l2-ctl` and only shown on Linux. It is saved and restored like the other camera settings. Needs an app server restart.
- `deno task start` installs `v4l2-ctl` on Linux when it is missing (see readme).
- Manual exposure has a fine tune slider under the exposure time: the list picks the coarse time, the slider lengthens or shortens it up to halfway to the neighbouring entry. The resulting time is shown in ms.
- The header shows the live camera frame size. Filter reset and on/off sit on the Image filter line.
- Layout is a functional draft until the window is drawn (`docs/features/hgc_ui/readme_hgc.md`).

**Size** (notes: `docs/features/hgc_size/notes_mgc.md`)
- New **Size** window with three tabs. It replaces the old Scale window.
- Calibrate: click two points a known distance apart on the live image (for example one cell of a 0.1 mm grid slide), type the distance in mm or µm, save. A magnifier follows the cursor; placed points can be dragged.
- Calibrate keeps a snapshot: the camera image from the moment the second point is set is saved with the measured line drawn in (`scans/size_calibration/`). Its thumbnail sits under the stored scale; click it to open the full image. Needs an app server restart.
- Measure: click points on the live image; every line shows its length and the last point the total. Drag a point to move it, click it to remove it.
- Reference: grid, ruler, or an object of typical size (human hair, red blood cell, …) or an own picture, semi-transparent over the live image. They stay on while the window is closed and get a switch-off icon in the top bar.
- Measure and Reference need a stored scale. A scale stored for another camera resolution is not used and the window says so.
- The Calibration window is now **Flat field** only.

**Fixed**
- Marking calibration points on the live image no longer moves the stage (the clicks used to reach mouse movement).

**Cockpit UI pass** (rules: `docs/features/hgc_ui/cockpit_rules.md`)
- No window scrolls any more at 1366 × 768 and larger. Only data lists scroll inside their own area (scans, saved training captures, recordings, macro commands, logs).
- Large windows have pictogram tabs, one pane per function: Scan → Area / Focus / Stitch / Scans; Training → Data / Stage / Draw / Model / Saved. Start scan and Capture stay in a fixed footer.
- Explanations moved out of the windows into tooltips. Hover (or focus) a field, a button or an **i** pictogram to read them. Every plain `title` now shows as the same instant tooltip.
- Every window header carries the pictogram of its tool, plus its state and quick actions (Filter on/off + reset, Statistics reset, Recordings refresh, Motion detection switch).
- Search (Ctrl+Shift+P) switches to the pane that holds the found control.
- Statistics is one table (a column per motor). Recordings is one line per session; the player opens for the selected one. Slide library shows projects and slides side by side.
- Auto stitch and Focus step have their own pictograms.
- Speed presets: Z focus is now 1 / 3 / 9 RPM for Slow / Normal / Fast (was 0.15 / 0.5 / 1.5). XY is unchanged.

**Removed** (moved to `archive/hub_panels/`)
- Motion and Optics windows: they only opened other windows, which Tools already does.
- Scan and AStitch buttons at the bottom of the Map window (same reason); the Scan button stays when a slide has no map yet.
- "Recapture" in Scale (Capture does the same).
- Camera settings button and Setup link in Quick settings. Camera is opened from Tools (or its pinned shortcut) only; the hardware line in Quick settings is now a read-only status.

## 2026-10-25

**Calibration**
- X/Y auto-calibrate (one button per axis in Setup) now measures over a long travel and waits until the image stops moving, so it works on drives that stick and then jump. It sets steps per pixel and backlash.
- It saves nothing, and says why, when the image did not move, the view has too little detail, or the two directions disagree.
- Progress and result show in the Setup status line below the axis rows.
- Setup X/Y rows show steps per pixel (**st/px**) and accept a typed value.

**Fixed**
- Motors no longer stop briefly once per second during long moves. The status reply blocked the firmware loop for ~70 ms; both serial ports now have a transmit buffer. Needs a re-flash. Details: `docs/features/hgc_usb_connection/usb_connection.md`.
- Free outline scan planned a single row: a bad saved Y calibration (17.21 st/px instead of ~0.03) squashed the outline. The new calibration refuses such values. Details: `docs/features/hgc_image_stitching/24-10-2026_freeoutline_problem/summary_mgc.md`.

**Removed** (moved to `archive/`)
- Setup "Motor tests & calibration": Calibrate all, motor cards with test moves, Steps, Stop all, Refresh, advanced calibration settings and results.
- Calibration checklist.
- "Manual movement" block in Setup. Speed and mouse movement stay in the toolbar; directions follow the Reverse buttons.
- Flat-field and Hardware crop panels (no longer reachable).

**Other**
- Flash button tooltip shows the compiler version.

## 2026-10-24
- Manual stitch panel removed.

## 2026-10-21
- Calibration overlay (scale, flat-field) added; camera settings reworked.

## 2026-10-09
- Free outline scan: scan an area outlined by focused points, with interpolated focus.

## 2026-09-28
- Live stitching (archived later).

## 2026-09-21
- Video recording, timelapse, zoom.

## 2026-09-16
- Calibration hub with checklist; scale (µm/pixel) tool; focus step / depth-of-field calibration; Test X / Test Y in the scan panel.

## 2026-09-15
- Flat-field (dust removal) correction.

## 2026-09-14
- OMM v1.0.0, first release.
