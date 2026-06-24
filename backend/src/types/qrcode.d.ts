declare module 'qrcode' {
  function toDataURL(text: string, options?: {
    width?: number;
    margin?: number;
    color?: { dark?: string; light?: string };
  }): Promise<string>;
  function toString(text: string, options?: any): Promise<string>;
  function toBuffer(text: string, options?: any): Promise<Buffer>;
}
