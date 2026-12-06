export type Color = readonly [number, number, number];

/** Integer raster primitives: opaque pixels only, with no antialiasing. */
export class Canvas {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array;

  constructor(width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new Error('Canvas dimensions must be positive integers.');
    }
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height * 3);
  }

  fill(color: Color): void {
    this.fillRect(0, 0, this.width, this.height, color);
  }

  fillRect(x: number, y: number, width: number, height: number, color: Color): void {
    const left = Math.max(0, Math.ceil(x));
    const right = Math.min(this.width, Math.ceil(x + width));
    const top = Math.max(0, Math.ceil(y));
    const bottom = Math.min(this.height, Math.ceil(y + height));
    for (let row = top; row < bottom; row++) {
      let offset = (row * this.width + left) * 3;
      for (let column = left; column < right; column++, offset += 3) {
        this.pixels[offset] = color[0];
        this.pixels[offset + 1] = color[1];
        this.pixels[offset + 2] = color[2];
      }
    }
  }

  circle(cx: number, cy: number, radius: number, color: Color): void {
    const radiusSquared = radius * radius;
    for (let row = Math.ceil(cy - radius); row <= Math.floor(cy + radius); row++) {
      const dy = row - cy;
      const extent = Math.floor(Math.sqrt(Math.max(0, radiusSquared - dy * dy)));
      this.fillRect(cx - extent, row, extent * 2 + 1, 1, color);
    }
  }

  ring(cx: number, cy: number, outerRadius: number, innerRadius: number, color: Color): void {
    if (innerRadius < 0 || outerRadius < innerRadius) {
      throw new Error('Ring radii are invalid.');
    }
    const outerSquared = outerRadius * outerRadius;
    const innerSquared = innerRadius * innerRadius;
    for (let row = Math.ceil(cy - outerRadius); row <= Math.floor(cy + outerRadius); row++) {
      for (let column = Math.ceil(cx - outerRadius); column <= Math.floor(cx + outerRadius); column++) {
        const distanceSquared = (column - cx) ** 2 + (row - cy) ** 2;
        if (distanceSquared <= outerSquared && distanceSquared >= innerSquared) {
          this.fillRect(column, row, 1, 1, color);
        }
      }
    }
  }

  roundedRect(x: number, y: number, width: number, height: number, radius: number, color: Color): void {
    const r = Math.max(0, Math.min(Math.floor(radius), Math.floor((width - 1) / 2), Math.floor((height - 1) / 2)));
    this.fillRect(x + r, y, width - 2 * r, height, color);
    this.fillRect(x, y + r, width, height - 2 * r, color);
    for (let dy = 0; dy < r; dy++) {
      const extent = Math.floor(Math.sqrt(r * r - (r - dy) ** 2));
      this.fillRect(x + r - extent, y + dy, width - 2 * r + 2 * extent, 1, color);
      this.fillRect(x + r - extent, y + height - dy - 1, width - 2 * r + 2 * extent, 1, color);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: Color, thickness = 1): void {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const endX = Math.round(x1);
    const endY = Math.round(y1);
    const dx = Math.abs(endX - x);
    const dy = -Math.abs(endY - y);
    const stepX = x < endX ? 1 : -1;
    const stepY = y < endY ? 1 : -1;
    let error = dx + dy;
    const inset = Math.floor(thickness / 2);
    while (true) {
      this.fillRect(x - inset, y - inset, thickness, thickness, color);
      if (x === endX && y === endY) break;
      const doubledError = error * 2;
      if (doubledError >= dy) { error += dy; x += stepX; }
      if (doubledError <= dx) { error += dx; y += stepY; }
    }
  }
}
