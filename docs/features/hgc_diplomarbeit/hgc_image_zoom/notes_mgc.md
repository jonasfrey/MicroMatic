# Image zoom — notes

16.11.2026 · machine-written · built from `zoom_in_everywhere.jpeg` + `readme_hgc.md` · taken over from OMM 28.11.2026

## Use
- wheel on live image → zoom at cursor (also over mouse jog / size overlays)
- zoomed → left drag on bare image → pan
- middle drag → pan, also while a tool owns the left button (mouse jog, size picking)
- overview bottom right → only while zoomed
  - frame = zoomed part · click / drag → move there
  - `2.6×` readout · fit button → whole image
- search (Ctrl+Shift+P): Show Whole Image · Zoom In / Out Live Image (no keys bound)
- resets: zoom out to 1× · camera stop · resolution / crop change · reload (not saved)
- limit: 1 camera px = 16 screen px
- time-lapse "crop to the zoomed view" → saves the zoomed part, fixed at start
- ML Training docked → the image keeps its place beside the dock, the zoom stays inside it
  - boxes follow the zoom · left button = boxes · wheel = zoom · middle drag = pan
  - stored image → zooms the same way · another image / "live" → whole image
- replaced the Digital zoom window (removed 28.11.2026)

## Code
- math → `webserved_dir/zoom_live.module.js` (tested: `tests/zoom_live_test.js`)
- UI → `webserved_dir/o_component__zoom_live.js`
- one CSS transform on the image layers: video, crop canvas, filter canvas, auto-move overlay
- box of the layers = window, or what the docked ML Training window leaves → `f_o_box__layout` in `camera_frame.module.js`
- layers cut off at that box → `f_s_clip__zoom_live`
- ML Training stage: boxes + stored image placed with `f_o_rect__zoomed` (`o_component__ml_stage.js`, tested: `tests/ml_training_browser_test.js`)
- overlays follow by reading the `#webcamVideo` box → size tool, motion detection
- size tool: ruler + grid label sized / kept inside the visible part
- motion overlay: canvas clipped to the box of the layers
- exposure stripes: at least 4 camera px wide
- recording crop → `f_o_roi__recording` in `o_recording.module.js`, stored in the run manifest

## Open
- overview sits under toasts (bottom right)
