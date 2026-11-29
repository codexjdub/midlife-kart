export interface PolaroidPhotoData {
  dataUrl: string;
  isPhotoFinish: boolean;
  marginSec: number;
  caption: string;
}

/**
 * Composites the live WebGL race canvas onto a nostalgic Polaroid photo frame
 * complete with track title, rank/time stamp, and a red "PHOTO FINISH!" badge
 * when the finish margin is < 0.6s.
 */
export function captureFinishPolaroid(
  sourceCanvas: HTMLCanvasElement,
  params: {
    trackName: string;
    racerName: string;
    coPilotName?: string;
    rank: number;
    timeFormatted: string;
    isPhotoFinish: boolean;
    marginSec: number;
  },
): PolaroidPhotoData | null {
  try {
    const W = 620;
    const H = 480;
    const padX = 28;
    const padTop = 26;
    const imgW = W - padX * 2;
    const imgH = 330;

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    // Warm Polaroid paper frame
    ctx.fillStyle = '#faf8f2';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    // Draw cropped/fitted WebGL frame
    const srcW = sourceCanvas.width || 1280;
    const srcH = sourceCanvas.height || 720;
    const srcAspect = srcW / Math.max(1, srcH);
    const dstAspect = imgW / imgH;
    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    if (srcAspect > dstAspect) {
      sw = srcH * dstAspect;
      sx = (srcW - sw) * 0.5;
    } else {
      sh = srcW / dstAspect;
      sy = (srcH - sh) * 0.5;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(padX, padTop, imgW, imgH);
    ctx.clip();
    ctx.drawImage(sourceCanvas, sx, sy, sw, sh, padX, padTop, imgW, imgH);

    // Subtle glossy vintage vignette on photo
    const vig = ctx.createRadialGradient(W * 0.5, padTop + imgH * 0.5, imgH * 0.35, W * 0.5, padTop + imgH * 0.5, imgW * 0.72);
    vig.addColorStop(0, 'rgba(255,255,255,0)');
    vig.addColorStop(1, 'rgba(15,23,42,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(padX, padTop, imgW, imgH);

    // Checkered finish strip & timestamp overlay in bottom-right of photo
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(padX + imgW - 156, padTop + imgH - 36, 148, 28);
    ctx.fillStyle = '#facc15';
    ctx.font = '800 17px monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(params.timeFormatted, padX + imgW - 16, padTop + imgH - 22);

    if (params.isPhotoFinish) {
      ctx.save();
      ctx.translate(padX + 116, padTop + 44);
      ctx.rotate(-0.11);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-102, -20, 204, 40);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.strokeRect(-102, -20, 204, 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📸 PHOTO FINISH!', 0, 1);
      ctx.restore();
    }
    ctx.restore();

    // Inner photo bezel border
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, padTop, imgW, imgH);

    // Handwritten-style bottom Polaroid caption
    const ord = params.rank === 1 ? '1ST' : params.rank === 2 ? '2ND' : params.rank === 3 ? '3RD' : `${params.rank}TH`;
    const duoLabel = params.coPilotName ? `${params.racerName} & ${params.coPilotName}` : params.racerName;
    const caption = params.isPhotoFinish
      ? `${duoLabel} • ${ord} BY ${params.marginSec.toFixed(2)}s!`
      : `${duoLabel} • ${ord} AT ${params.trackName.toUpperCase()}`;

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 26px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, W * 0.5, padTop + imgH + 46, W - 64);

    ctx.fillStyle = '#475569';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`MIDLIFE KART v4.0  •  ${params.trackName}  •  ${params.timeFormatted}`, W * 0.5, padTop + imgH + 86);

    return {
      dataUrl: c.toDataURL('image/png'),
      isPhotoFinish: params.isPhotoFinish,
      marginSec: params.marginSec,
      caption,
    };
  } catch {
    return null;
  }
}
