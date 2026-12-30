// Glow made by shrinking the frame, keeping its bright parts, blurring through
// smaller copies and adding the result back. No ctx.filter, which Safari lacks.

const LEVELS = 5; // 1/2, 1/4, 1/8, 1/16, 1/32

export function createBloom() {
  const steps = Array.from({ length: LEVELS }, () => {
    const canvas = document.createElement('canvas');
    return { canvas, ctx: canvas.getContext('2d', { alpha: false }) };
  });

  const copy = (from, to) => {
    to.ctx.globalCompositeOperation = 'copy';
    to.ctx.drawImage(from, 0, 0, to.canvas.width, to.canvas.height);
  };
  const add = (from, to, alpha) => {
    to.ctx.globalCompositeOperation = 'lighter';
    to.ctx.globalAlpha = alpha;
    to.ctx.drawImage(from.canvas, 0, 0, to.canvas.width, to.canvas.height);
    to.ctx.globalAlpha = 1;
  };

  return {
    resize(w, h) {
      steps.forEach(({ canvas }, k) => {
        canvas.width = Math.max(2, Math.round(w / 2 ** (k + 1)));
        canvas.height = Math.max(2, Math.round(h / 2 ** (k + 1)));
      });
    },

    /** Adds glow to `canvas`. Strength 0-1. */
    apply(ctx, canvas, strength) {
      if (strength <= 0) return;
      copy(canvas, steps[0]);
      copy(steps[0].canvas, steps[1]);

      // Bright pass on the quarter-size copy: (2x)², so mid-tones drop away.
      const quarter = steps[1];
      quarter.ctx.globalCompositeOperation = 'multiply';
      quarter.ctx.drawImage(quarter.canvas, 0, 0);
      quarter.ctx.globalCompositeOperation = 'lighter';
      quarter.ctx.drawImage(quarter.canvas, 0, 0);
      quarter.ctx.drawImage(quarter.canvas, 0, 0);

      for (let k = 2; k < LEVELS; k++) copy(steps[k - 1].canvas, steps[k]);
      for (let k = LEVELS - 1; k > 2; k--) add(steps[k], steps[k - 1], 0.8);

      const { width, height } = canvas;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, strength * 0.22);
      ctx.drawImage(quarter.canvas, 0, 0, width, height);
      ctx.globalAlpha = Math.min(1, strength * 0.5);
      ctx.drawImage(steps[2].canvas, 0, 0, width, height);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },

    destroy() {
      steps.forEach(({ canvas }) => {
        canvas.width = canvas.height = 0;
      });
    },
  };
}
