export function previewCanPlay(state: { playing: boolean; visible: boolean; pageVisible: boolean; focused: boolean; reduced: boolean }) {
  return state.playing && state.visible && state.pageVisible && !state.focused && !state.reduced;
}

export function previewKeyboardChapter(key: string, current: number, count: number): number | null {
  if (count < 1) return null;
  if (key === "ArrowRight") return (current + 1) % count;
  if (key === "ArrowLeft") return (current + count - 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
