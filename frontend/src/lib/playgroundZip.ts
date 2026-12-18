type ZipSource = { path: string; code: string };
const encoder = new TextEncoder();
const crcTable = Uint32Array.from({length:256}, (_, byte) => {
  let value = byte;
  for (let bit=0;bit<8;bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
const crc32 = (data: Uint8Array) => {
  let state = 0xffffffff;
  for (const byte of data) state = crcTable[(state ^ byte) & 255] ^ (state >>> 8);
  return (state ^ 0xffffffff) >>> 0;
};
function header(length: number) {
  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  return { bytes, short: (at:number,value:number) => view.setUint16(at,value,true), long: (at:number,value:number) => view.setUint32(at,value,true) };
}
function safeEntry(path: string) {
  return path.length > 0 && !path.includes("\\") && !path.includes("\0") && !/^[A-Za-z]:/.test(path) &&
    path.split("/").every(part => !!part && part !== "." && part !== "..");
}
export function createPlaygroundZip(files: readonly ZipSource[], folders: readonly string[]) {
  const local: BlobPart[] = [], central: BlobPart[] = [];
  const fileNames = new Set(files.map(file=>file.path));
  const entries = [
    ...Array.from(new Set(folders)).sort().map(path=>({path,code:"",dir:true})),
    ...files.map(file=>({...file,dir:false})),
  ];
  if (entries.length > 65535 || fileNames.size !== files.length || entries.some(entry=>!safeEntry(entry.path) || (entry.dir && fileNames.has(entry.path))))
    throw new Error("Some project paths cannot be exported.");
  let offset=0, directorySize=0;
  for (const entry of entries) {
    const name=encoder.encode(entry.path+(entry.dir?"/":""));
    const data=encoder.encode(entry.code);
    if (name.length>65535 || offset + data.length > 0xffffffff - 65536) throw new Error("This project is too large to export.");
    const checksum=crc32(data);
    const lh=header(30); lh.long(0,0x04034b50); lh.short(4,20); lh.short(6,0x0800);
    lh.short(12,33); lh.long(14,checksum); lh.long(18,data.length); lh.long(22,data.length); lh.short(26,name.length);
    const ch=header(46); ch.long(0,0x02014b50); ch.short(4,20); ch.short(6,20); ch.short(8,0x0800);
    ch.short(14,33); ch.long(16,checksum); ch.long(20,data.length); ch.long(24,data.length); ch.short(28,name.length);
    ch.long(38,entry.dir?0x10:0); ch.long(42,offset);
    local.push(lh.bytes,name,data); central.push(ch.bytes,name);
    offset += lh.bytes.length+name.length+data.length;
    directorySize += ch.bytes.length+name.length;
  }
  const end=header(22); end.long(0,0x06054b50); end.short(8,entries.length); end.short(10,entries.length);
  end.long(12,directorySize); end.long(16,offset);
  return new Blob([...local,...central,end.bytes],{type:"application/zip"});
}

export function downloadPlaygroundZip(files: readonly ZipSource[], folders: readonly string[]) {
  const blob = createPlaygroundZip(files,folders);
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement("a");
  anchor.href=url; anchor.download="gauntlex-playground.zip";
  document.body.append(anchor); anchor.click(); anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
