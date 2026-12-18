// Wraps one PNG image in an ICO container (supported since Windows Vista
// and by every browser and favicon crawler): a 6-byte ICONDIR header plus
// one 16-byte ICONDIRENTRY pointing at the PNG bytes, which follow as-is.
export function pngToIco(png: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  const header = new DataView(new ArrayBuffer(22));
  header.setUint16(0, 0, true); // reserved
  header.setUint16(2, 1, true); // type: icon
  header.setUint16(4, 1, true); // one image
  header.setUint8(6, size >= 256 ? 0 : size); // width (0 = 256)
  header.setUint8(7, size >= 256 ? 0 : size); // height
  header.setUint8(8, 0); // no palette
  header.setUint8(9, 0); // reserved
  header.setUint16(10, 1, true); // color planes
  header.setUint16(12, 32, true); // bits per pixel
  header.setUint32(14, png.byteLength, true); // image size
  header.setUint32(18, 22, true); // image offset
  const ico = new Uint8Array(new ArrayBuffer(22 + png.byteLength));
  ico.set(new Uint8Array(header.buffer), 0);
  ico.set(png, 22);
  return ico;
}
