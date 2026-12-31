// Finds hands in camera frames, away from the page so drawing and sound never wait for it.
let finder, spare, slow = 0, count = 0;
onmessage = async ({ data }) => {
  if (data.lib) {
    try {
      const { FilesetResolver, HandLandmarker } = await import(`${data.lib}/vision_bundle.mjs`);
      const files = await FilesetResolver.forVisionTasks(`${data.lib}/wasm`);
      const make = delegate => HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: data.model, delegate }, runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35,
      });
      try { finder = await make('GPU'); spare = () => make('CPU'); }
      catch { finder = await make('CPU'); }
      postMessage({ ready: true });
    } catch (e) { postMessage({ failed: String(e?.message || e) }); }
    return;
  }
  let hands = null;
  const began = performance.now();
  try { hands = finder.detectForVideo(data.frame, data.t).landmarks; } catch (e) { console.warn('Skipped a frame', e); }
  data.frame.close();
  // Without a real graphics chip the processor is quicker. Skip the first frames, which always lag.
  if (spare && ++count > 3) {
    slow = performance.now() - began > 110 ? slow + 1 : 0;
    if (count > 40) spare = null;
    else if (slow === 4) {
      const make = spare; spare = null;
      try { const next = await make(); finder.close(); finder = next; } catch (e) { console.warn('Kept the slow tracker', e); }
    }
  }
  postMessage({ hands, t: data.t });
};
