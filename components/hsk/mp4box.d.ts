// mp4box 0.5.2 ships CommonJS exports without TypeScript declarations.
declare module "mp4box" {
  export function createFile(): unknown;
  export class DataStream {
    constructor(buffer?: ArrayBuffer, byteOffset?: number, endianness?: boolean);
    static BIG_ENDIAN: boolean;
    buffer: ArrayBuffer;
  }
}
