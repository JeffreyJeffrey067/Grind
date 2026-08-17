import zlib from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function encodePNG(width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const LIME = [163, 230, 53]
const DARK = [11, 11, 13]

function renderIcon(size, maskable) {
  const SS = 4
  const w = size * SS
  const out = Buffer.alloc(w * w * 4)

  const cx = w / 2
  const cy = w / 2

  const pad = maskable ? w * 0.08 : w * 0.045
  const R = w / 2 - pad
  const ringR = R * (maskable ? 0.42 : 0.56)
  const ringW = R * (maskable ? 0.22 : 0.22)
  const startAngle = -Math.PI / 2
  const sweep = Math.PI * 1.68

  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const dist = Math.hypot(dx, dy)
      const i = (y * w + x) * 4

      if (maskable) {
        out[i] = DARK[0]
        out[i + 1] = DARK[1]
        out[i + 2] = DARK[2]
        out[i + 3] = 255
      } else {
        if (dist > R) {
          out[i + 3] = 0
          continue
        }
        out[i] = DARK[0]
        out[i + 1] = DARK[1]
        out[i + 2] = DARK[2]
        out[i + 3] = 255
      }

      const inRing = dist >= ringR - ringW / 2 && dist <= ringR + ringW / 2
      if (inRing) {
        const angle = Math.atan2(dy, dx)
        let rel = angle - startAngle
        while (rel < 0) rel += Math.PI * 2
        if (rel <= sweep) {
          out[i] = LIME[0]
          out[i + 1] = LIME[1]
          out[i + 2] = LIME[2]
        }
      }
    }
  }

  const small = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = [0, 0, 0, 0]
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const si = (((y * SS + sy) * w + x * SS + sx) * 4)
          const a = out[si + 3] / 255
          r[0] += out[si] * a
          r[1] += out[si + 1] * a
          r[2] += out[si + 2] * a
          r[3] += out[si + 3]
        }
      }
      const n = SS * SS
      const o = (y * size + x) * 4
      small[o] = Math.round(r[0] / n)
      small[o + 1] = Math.round(r[1] / n)
      small[o + 2] = Math.round(r[2] / n)
      small[o + 3] = Math.round(r[3] / n)
    }
  }
  return small
}

mkdirSync('public', { recursive: true })
writeFileSync('public/icon-192.png', encodePNG(192, 192, renderIcon(192, false)))
writeFileSync('public/icon-512.png', encodePNG(512, 512, renderIcon(512, false)))
writeFileSync('public/icon-maskable-512.png', encodePNG(512, 512, renderIcon(512, true)))
console.log('Icons gerados.')