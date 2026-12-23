export interface FileLike {
  type: string;
}

/** A negative room counts as 0. */
export function selectUploadFiles<T extends FileLike>(files: readonly T[], room: number): T[] {
  return files.filter((file) => file.type.startsWith('image/')).slice(0, Math.max(room, 0));
}
