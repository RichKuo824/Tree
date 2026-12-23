/**
 * Reusable, gesture-ready action layer for Gesture Tree.
 *
 * Groups the four core interactions requested for future hand-gesture integration:
 * 1. 旋轉 (Rotate):   rotateBy, setAutoRotate, toggleAutoRotate, resetView
 * 2. 掛飾 (Ornament): selectOrnament, hangOrnamentAuto, hangOrnamentAt, clearOrnaments
 * 3. 風雪 (Snow):     setSnow, toggleSnow
 * 4. 點燈 (Lights):   setLightLevel, cycleLightLevel, cycleLightMode
 *
 * Both DOM buttons and future MediaPipe / hand-gesture handlers can call the same methods.
 */

export function createSceneActions(treeApp, { onStateChange } = {}) {
  const notify = (extra) => {
    if (typeof onStateChange === 'function') {
      onStateChange(treeApp.getState(), extra);
    }
    return treeApp.getState();
  };

  const actions = {
    // ---------- 1. 旋轉 (Rotation) ----------
    rotateBy(deltaRadians) {
      treeApp.rotateBy(deltaRadians);
      return notify();
    },
    applyGestureRotation(deltaRadians) {
      // Quiet high-frequency continuous rotation without triggering full DOM re-sync
      treeApp.rotateBy(deltaRadians);
    },
    setGestureControlActive(active) {
      treeApp.setGestureControlActive(active);
    },
    isUserDragging() {
      return treeApp.isUserDragging();
    },
    setAutoRotate(enabled) {
      treeApp.setAutoRotate(enabled);
      return notify();
    },
    toggleAutoRotate() {
      treeApp.setAutoRotate(!treeApp.isAutoRotating());
      return notify();
    },
    resetView() {
      treeApp.resetView();
      return notify();
    },

    // ---------- 2. 掛飾 (Ornaments) ----------
    selectOrnament(typeId) {
      const selected = treeApp.setSelectedOrnament(typeId);
      return notify({ selectedOrnament: selected });
    },
    hangOrnamentAuto(typeId) {
      const result = treeApp.hangOrnamentAuto(typeId);
      return notify({ ornamentResult: result });
    },
    hangOrnamentAt(worldPoint, typeId) {
      const result = treeApp.hangOrnamentAt(worldPoint, typeId);
      return notify({ ornamentResult: result });
    },
    setPinchPreview(active, normX, normY) {
      if (typeof treeApp.setPinchPreview === 'function') {
        treeApp.setPinchPreview(active, normX, normY);
      }
    },
    hangOrnamentFromNormalized(normX, normY, typeId) {
      const result = treeApp.hangOrnamentFromNormalized(normX, normY, typeId);
      return notify({ ornamentResult: result });
    },
    setWindState(snowBoost, windX) {
      if (typeof treeApp.setWindState === 'function') {
        treeApp.setWindState(snowBoost, windX);
      }
    },
    autoDecorate(options) {
      const result = treeApp.autoDecorate(options);
      return notify({ autoDecorateResult: result });
    },
    setCustomImage(asset) {
      treeApp.setCustomImageAsset(asset);
      return notify({ customImageUpdated: Boolean(asset) });
    },
    setCustomTopper() {
      const ok = treeApp.setCustomTopper();
      return notify({ topperUpdated: ok ? 'custom' : 'missing' });
    },
    resetTopper() {
      treeApp.resetTopperToStar();
      return notify({ topperUpdated: 'star' });
    },
    clearOrnaments() {
      const removed = treeApp.clearOrnaments();
      return notify({ removedOrnaments: removed });
    },
    getOrnamentStatus() {
      const s = treeApp.getState();
      return {
        count: s.ornamentCount,
        max: s.maxOrnaments,
        selected: s.selectedOrnament,
      };
    },

    // ---------- 3. 風雪 (Snow) ----------
    setSnow(enabled) {
      treeApp.setSnowEnabled(enabled);
      return notify();
    },
    toggleSnow() {
      treeApp.toggleSnow();
      return notify();
    },

    // ---------- 4. 點燈 (Lights) ----------
    setLightLevel(levelId) {
      treeApp.setLightLevel(levelId);
      return notify();
    },
    cycleLightLevel() {
      treeApp.cycleLightLevel();
      return notify();
    },
    cycleLightMode() {
      treeApp.cycleLightMode();
      return notify();
    },

    // ---------- 形態 / 配色 / 重設 / 擷取 ----------
    setFormation(formation) {
      treeApp.setFormation(formation);
      return notify();
    },
    setPalette(paletteId) {
      treeApp.setPalette(paletteId);
      return notify();
    },
    resetAll() {
      treeApp.resetScene();
      return notify();
    },
    renderSnapshotNow() {
      return treeApp.renderSnapshotNow();
    },
    getState() {
      return treeApp.getState();
    },
  };

  return actions;
}
