// The calling store holds one origin-wide Web Lock for reads and writes, including
// migration and key creation. The key never enters chrome.storage or a sync service.
const algorithm = 'AES-GCM';
const version = 2;
const context = new TextEncoder().encode('salaryIsland/v' + version);

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('salary-island-keys', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('keys');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function keyTransaction(db, freshKey) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('keys', freshKey ? 'readwrite' : 'readonly');
    const store = tx.objectStore('keys');
    const result = freshKey ? store.add(freshKey, 'local') : store.get('local');
    tx.oncomplete = () => resolve(result.result);
    tx.onabort = () => reject(tx.error);
  });
}

async function localKey(create) {
  const db = await openDatabase();
  try {
    const key = await keyTransaction(db);
    if (key) return key;
    if (!create) throw new Error('缺少本机密钥，已保留原记录。');
    const fresh = await crypto.subtle.generateKey(
      { name: algorithm, length: 256 }, false, ['encrypt', 'decrypt']
    );
    // Wait for the key to commit before writing ciphertext, even on first use.
    await keyTransaction(db, fresh);
    return fresh;
  } finally {
    db.close();
  }
}

function encode(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function decode(text) {
  return Uint8Array.from(atob(text), ch => ch.charCodeAt(0));
}

export async function seal(state) {
  const key = await localKey(true);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: algorithm, iv, additionalData: context }, key,
    new TextEncoder().encode(JSON.stringify(state))
  );
  return { schema: version, iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) };
}

export async function unseal(record) {
  if (record?.schema !== version || typeof record.iv !== 'string' ||
      typeof record.ciphertext !== 'string') {
    throw new Error('无法识别本地设置，原数据已保留。请检查扩展版本。');
  }
  const key = await localKey(false);
  try {
    const iv = decode(record.iv);
    if (iv.length !== 12) throw new Error();
    const clear = await crypto.subtle.decrypt(
      { name: algorithm, iv, additionalData: context }, key, decode(record.ciphertext)
    );
    return JSON.parse(new TextDecoder().decode(clear));
  } catch {
    throw new Error('本机记录未能通过解密校验，已保留原数据。');
  }
}
