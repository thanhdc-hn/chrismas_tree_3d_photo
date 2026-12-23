/** Danh sách tên tệp trong manifest.json; nội dung sai định dạng được coi như rỗng. */
export function parseManifest(json: unknown): string[] {
  return Array.isArray(json) ? json.filter((item) => typeof item === 'string') : [];
}
