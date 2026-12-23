export interface FileLike {
  type: string;
}

/** Giữ các tệp ảnh, tối đa `room` tệp đầu tiên. `room` âm được coi là 0. */
export function selectUploadFiles<T extends FileLike>(files: readonly T[], room: number): T[] {
  return files.filter((file) => file.type.startsWith('image/')).slice(0, Math.max(room, 0));
}
