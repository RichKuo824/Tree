import * as THREE from 'three';

export const MAX_ORNAMENTS = 24;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ORNAMENT_TYPES = [
  { id: 'bauble', label: '聖誕球', colorHint: '#EA4335' },
  { id: 'star', label: '星星', colorHint: '#FBBC05' },
  { id: 'bell', label: '鈴鐺', colorHint: '#E6A82E' },
  { id: 'candyCane', label: '糖果拐杖', colorHint: '#EA4335' },
  { id: 'gingerbread', label: '薑餅人', colorHint: '#C47E44' },
  { id: 'stocking', label: '小襪子', colorHint: '#D93025' },
];

export const CUSTOM_ORNAMENT_META = { id: 'custom', label: '自訂圖片' };

/**
 * Processes a user-selected local image file completely client-side into a crisp
 * 256x256 CanvasTexture (never uploads anywhere, safe for PNG card export).
 * Detects whether the image has transparency so cutouts render as stickers and
 * opaque photos render inside gleaming circular medallions.
 */
export function buildCustomImageAsset(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('請選擇圖片檔案（PNG、JPG、WebP 或 GIF）。'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error('圖片檔案過大（上限 10 MB），請選擇較小的圖片。'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);

        // Quick transparency probe on a tiny 32x32 sample
        const probe = document.createElement('canvas');
        probe.width = 32;
        probe.height = 32;
        const pctx = probe.getContext('2d');
        pctx.drawImage(img, 0, 0, 32, 32);
        const probeData = pctx.getImageData(0, 0, 32, 32).data;
        let transparentPixels = 0;
        for (let i = 3; i < probeData.length; i += 4) {
          if (probeData[i] < 220) transparentPixels += 1;
        }
        const hasAlpha = transparentPixels >= 40;

        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;

        if (hasAlpha) {
          // Contain with clean margin so cutout stickers are never clipped
          const pad = 14;
          const avail = size - pad * 2;
          const scale = Math.min(avail / srcW, avail / srcH);
          const drawW = srcW * scale;
          const drawH = srcH * scale;
          ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
        } else {
          // Center cover crop so opaque photos fill circular medallions nicely
          const scale = Math.max(size / srcW, size / srcH);
          const drawW = srcW * scale;
          const drawH = srcH * scale;
          ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;

        resolve({
          texture,
          hasAlpha,
          dataUrl: canvas.toDataURL('image/png'),
          fileName: file.name || 'custom-image',
        });
      } catch (err) {
        reject(new Error('圖片處理失敗，請換一張圖片再試。'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('無法讀取這張圖片，請確認檔案未損毀。'));
    };
    img.src = objectUrl;
  });
}

export const ORNAMENT_COLOR_CYCLE = {
  classic: [0xea4335, 0x4285f4, 0xfbbc05, 0x34a853],
  champagne: [0xe6b85c, 0xf5dfb0, 0xd49a52, 0xc7a36b],
  aurora: [0x42e8f5, 0x9b8cff, 0x34f5b5, 0x6cb8ff],
};

function createCandyStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 64);

  ctx.fillStyle = '#e53935';
  for (let i = -64; i < 128; i += 20) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 10, 0);
    ctx.lineTo(i + 42, 64);
    ctx.lineTo(i + 32, 64);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shared geometry/material factory so repeated hanging stays lightweight on mobile.
 */
export function createOrnamentFactory() {
  const candyTex = createCandyStripeTexture();

  const shared = {
    goldMat: new THREE.MeshStandardMaterial({
      color: 0xffd15c,
      emissive: 0xb87a00,
      emissiveIntensity: 0.22,
      roughness: 0.25,
      metalness: 0.72,
    }),
    redRibbonMat: new THREE.MeshStandardMaterial({
      color: 0xea4335,
      roughness: 0.42,
      metalness: 0.1,
    }),
    whiteMat: new THREE.MeshStandardMaterial({
      color: 0xf8fbff,
      roughness: 0.65,
      metalness: 0.05,
    }),
    candyMat: new THREE.MeshStandardMaterial({
      map: candyTex,
      roughness: 0.3,
      metalness: 0.08,
    }),
    gingerMat: new THREE.MeshStandardMaterial({
      color: 0xc27a3d,
      roughness: 0.82,
      metalness: 0.02,
    }),
    icingGreenMat: new THREE.MeshStandardMaterial({
      color: 0x34a853,
      roughness: 0.5,
    }),
    stockingRedMat: new THREE.MeshStandardMaterial({
      color: 0xd93025,
      roughness: 0.72,
      metalness: 0.04,
    }),
    baubleGeo: new THREE.SphereGeometry(0.145, 16, 14),
    capGeo: new THREE.CylinderGeometry(0.046, 0.052, 0.055, 10),
    loopGeo: new THREE.TorusGeometry(0.036, 0.01, 6, 14),
    tinySphereGeo: new THREE.SphereGeometry(0.022, 8, 8),
  };

  // Star geometry
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 0.17 : 0.075;
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();
  shared.starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  shared.starGeo.center();

  // Bell geometry (LatheGeometry)
  const bellPoints = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.05, 0.13),
    new THREE.Vector2(0.085, 0.08),
    new THREE.Vector2(0.11, -0.02),
    new THREE.Vector2(0.15, -0.1),
    new THREE.Vector2(0.165, -0.12),
    new THREE.Vector2(0.13, -0.12),
  ];
  shared.bellGeo = new THREE.LatheGeometry(bellPoints, 18);

  // Candy cane curve
  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, -0.17, 0),
    new THREE.Vector3(0.05, 0.05, 0),
    new THREE.Vector3(0.035, 0.135, 0),
    new THREE.Vector3(-0.025, 0.165, 0),
    new THREE.Vector3(-0.085, 0.12, 0),
    new THREE.Vector3(-0.085, 0.055, 0),
  ]);
  shared.caneGeo = new THREE.TubeGeometry(caneCurve, 22, 0.034, 8, false);

  // Stocking shape (clean L-boot silhouette centered nicely)
  const bootShape = new THREE.Shape();
  bootShape.moveTo(-0.065, 0.11);
  bootShape.lineTo(0.065, 0.11);
  bootShape.lineTo(0.065, -0.045);
  bootShape.lineTo(0.135, -0.045);
  bootShape.quadraticCurveTo(0.19, -0.045, 0.19, -0.105);
  bootShape.quadraticCurveTo(0.19, -0.165, 0.125, -0.165);
  bootShape.lineTo(-0.03, -0.165);
  bootShape.quadraticCurveTo(-0.075, -0.165, -0.075, -0.11);
  bootShape.closePath();
  shared.stockingGeo = new THREE.ExtrudeGeometry(bootShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  shared.stockingGeo.center();

  // Reusable gingerbread & custom image medallion geometries
  shared.headGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.045, 16);
  shared.torsoGeo = new THREE.CylinderGeometry(0.072, 0.085, 0.13, 14);
  shared.limbGeo = new THREE.CapsuleGeometry(0.026, 0.075, 4, 8);
  shared.cuffGeo = new THREE.BoxGeometry(0.155, 0.065, 0.092);
  shared.medallionRimGeo = new THREE.TorusGeometry(0.165, 0.022, 10, 28);
  shared.medallionFaceGeo = new THREE.CircleGeometry(0.16, 28);
  shared.medallionCoreGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.026, 28);
  shared.stickerPlaneGeo = new THREE.PlaneGeometry(0.36, 0.36);

  // Active custom image texture state (cached & disposed cleanly when replaced)
  let customAsset = null;
  let customFaceMat = null;
  let customStickerMat = null;

  const disposeCustomMaterials = () => {
    if (customFaceMat) {
      customFaceMat.dispose();
      customFaceMat = null;
    }
    if (customStickerMat) {
      customStickerMat.dispose();
      customStickerMat = null;
    }
  };

  function setCustomAsset(asset) {
    disposeCustomMaterials();
    if (customAsset && customAsset.texture && customAsset.texture !== asset?.texture) {
      customAsset.texture.dispose();
    }
    customAsset = asset || null;
    if (!customAsset) return null;

    if (customAsset.hasAlpha) {
      customStickerMat = new THREE.MeshBasicMaterial({
        map: customAsset.texture,
        alphaTest: 0.32,
        side: THREE.DoubleSide,
      });
    } else {
      customFaceMat = new THREE.MeshBasicMaterial({
        map: customAsset.texture,
      });
    }
    return customAsset;
  }

  function hasCustomAsset() {
    return Boolean(customAsset);
  }

  function buildCustomModel(scale = 1.0, includeLoop = true) {
    const model = new THREE.Group();
    if (!customAsset) return model;

    if (customAsset.hasAlpha && customStickerMat) {
      const plane = new THREE.Mesh(shared.stickerPlaneGeo, customStickerMat);
      model.add(plane);
      if (includeLoop) {
        const loop = new THREE.Mesh(shared.loopGeo, shared.goldMat);
        loop.position.y = 0.2;
        model.add(loop);
      }
    } else if (customFaceMat) {
      const rim = new THREE.Mesh(shared.medallionRimGeo, shared.goldMat);
      const core = new THREE.Mesh(shared.medallionCoreGeo, shared.goldMat);
      core.rotation.x = Math.PI / 2;
      const front = new THREE.Mesh(shared.medallionFaceGeo, customFaceMat);
      front.position.z = 0.016;
      const back = new THREE.Mesh(shared.medallionFaceGeo, customFaceMat);
      back.position.z = -0.016;
      back.rotation.y = Math.PI;
      model.add(rim, core, front, back);
      if (includeLoop) {
        const loop = new THREE.Mesh(shared.loopGeo, shared.goldMat);
        loop.position.y = 0.205;
        model.add(loop);
      }
    }

    if (scale !== 1.0) {
      model.scale.setScalar(scale);
    }
    return model;
  }

  // Per-instance bauble materials cached by hex color
  const baubleMats = new Map();
  const getBaubleMat = (hex) => {
    if (!baubleMats.has(hex)) {
      baubleMats.set(
        hex,
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.18,
          metalness: 0.62,
          emissive: hex,
          emissiveIntensity: 0.08,
        })
      );
    }
    return baubleMats.get(hex);
  };

  function create(type, paletteId = 'classic', colorIndex = 0) {
    const group = new THREE.Group();
    group.userData.ornamentType = type;

    if (type === 'bauble') {
      const colors = ORNAMENT_COLOR_CYCLE[paletteId] || ORNAMENT_COLOR_CYCLE.classic;
      const hex = colors[colorIndex % colors.length];
      const sphere = new THREE.Mesh(shared.baubleGeo, getBaubleMat(hex));
      const cap = new THREE.Mesh(shared.capGeo, shared.goldMat);
      cap.position.y = 0.145;
      const loop = new THREE.Mesh(shared.loopGeo, shared.goldMat);
      loop.position.y = 0.19;
      group.add(sphere, cap, loop);
    } else if (type === 'star') {
      const star = new THREE.Mesh(shared.starGeo, shared.goldMat);
      const loop = new THREE.Mesh(shared.loopGeo, shared.goldMat);
      loop.position.y = 0.175;
      group.add(star, loop);
    } else if (type === 'bell') {
      const bell = new THREE.Mesh(shared.bellGeo, shared.goldMat);
      const clapper = new THREE.Mesh(shared.tinySphereGeo, shared.goldMat);
      clapper.position.y = -0.125;
      const bowL = new THREE.Mesh(shared.loopGeo, shared.redRibbonMat);
      bowL.position.set(-0.036, 0.155, 0.015);
      bowL.rotation.z = -0.45;
      const bowR = new THREE.Mesh(shared.loopGeo, shared.redRibbonMat);
      bowR.position.set(0.036, 0.155, 0.015);
      bowR.rotation.z = 0.45;
      group.add(bell, clapper, bowL, bowR);
    } else if (type === 'candyCane') {
      const cane = new THREE.Mesh(shared.caneGeo, shared.candyMat);
      cane.rotation.z = 0.18;
      group.add(cane);
    } else if (type === 'gingerbread') {
      const head = new THREE.Mesh(shared.headGeo, shared.gingerMat);
      head.rotation.x = Math.PI / 2;
      head.position.set(0, 0.105, 0);

      const torso = new THREE.Mesh(shared.torsoGeo, shared.gingerMat);
      torso.scale.set(1, 1, 0.5);
      torso.position.set(0, -0.005, 0);

      const armL = new THREE.Mesh(shared.limbGeo, shared.gingerMat);
      armL.rotation.z = 1.15;
      armL.position.set(-0.105, 0.025, 0);

      const armR = new THREE.Mesh(shared.limbGeo, shared.gingerMat);
      armR.rotation.z = -1.15;
      armR.position.set(0.105, 0.025, 0);

      const legL = new THREE.Mesh(shared.limbGeo, shared.gingerMat);
      legL.rotation.z = 0.25;
      legL.position.set(-0.048, -0.115, 0);

      const legR = new THREE.Mesh(shared.limbGeo, shared.gingerMat);
      legR.rotation.z = -0.25;
      legR.position.set(0.048, -0.115, 0);

      const eyeL = new THREE.Mesh(shared.tinySphereGeo, shared.whiteMat);
      eyeL.scale.setScalar(0.62);
      eyeL.position.set(-0.026, 0.12, 0.024);

      const eyeR = new THREE.Mesh(shared.tinySphereGeo, shared.whiteMat);
      eyeR.scale.setScalar(0.62);
      eyeR.position.set(0.026, 0.12, 0.024);

      const btn1 = new THREE.Mesh(shared.tinySphereGeo, shared.redRibbonMat);
      btn1.scale.setScalar(0.68);
      btn1.position.set(0, 0.02, 0.036);

      const btn2 = new THREE.Mesh(shared.tinySphereGeo, shared.icingGreenMat);
      btn2.scale.setScalar(0.68);
      btn2.position.set(0, -0.032, 0.036);

      const loop = new THREE.Mesh(shared.loopGeo, shared.goldMat);
      loop.scale.setScalar(0.8);
      loop.position.y = 0.195;

      group.add(head, torso, armL, armR, legL, legR, eyeL, eyeR, btn1, btn2, loop);
    } else if (type === 'custom' && customAsset) {
      group.add(buildCustomModel(1.0, true));
    } else {
      // stocking
      const boot = new THREE.Mesh(shared.stockingGeo, shared.stockingRedMat);
      const cuff = new THREE.Mesh(shared.cuffGeo, shared.whiteMat);
      cuff.position.set(-0.055, 0.12, 0);
      const loop = new THREE.Mesh(shared.loopGeo, shared.goldMat);
      loop.scale.setScalar(0.8);
      loop.position.set(-0.095, 0.175, 0);
      group.add(boot, cuff, loop);
    }

    return group;
  }

  function dispose() {
    candyTex.dispose();
    disposeCustomMaterials();
    if (customAsset && customAsset.texture) {
      customAsset.texture.dispose();
      customAsset = null;
    }
    Object.values(shared).forEach((item) => {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    });
    baubleMats.forEach((m) => m.dispose());
  }

  return {
    create,
    setCustomAsset,
    hasCustomAsset,
    buildCustomTopper: () => buildCustomModel(2.35, false),
    dispose,
  };
}
