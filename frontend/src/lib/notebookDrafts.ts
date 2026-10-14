export type NotebookNote = {
  id: string; title: string; content: string; folder: string; taskSlug?: string;
  starred: boolean; createdAt: string; updatedAt: string; dirty?: boolean;
};

/** Local edits survive reload/offline recovery until the server confirms them. */
export function mergeNotebookNotes(local: NotebookNote[], remote: NotebookNote[]): NotebookNote[] {
  const pending = local.filter(note => note.dirty || note.id.startsWith("local-"));
  const ids = new Set(pending.map(note => note.id));
  return [...pending, ...remote.filter(note => !ids.has(note.id))];
}

/** A slow save must never replace edits typed while that request was running. */
export function reconcileSavedNote(current: NotebookNote[], sent: NotebookNote, saved: NotebookNote): NotebookNote[] {
  return current.map(note => {
    if (note.id !== sent.id) return note;
    const changed = note.title !== sent.title || note.content !== sent.content || note.folder !== sent.folder || note.starred !== sent.starred;
    return changed ? { ...note, id: saved.id, dirty: true } : { ...saved, dirty: false };
  });
}
