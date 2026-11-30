/** Store only the directory handle that the user explicitly paired on this origin. */
export async function guardianDirectory(handle) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open('gnarly-guardian-directory', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('pairing');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('pairing', handle ? 'readwrite' : 'readonly');
      const store = tx.objectStore('pairing');
      const request = handle ? store.put(handle, 'directory') : store.get('directory');
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
