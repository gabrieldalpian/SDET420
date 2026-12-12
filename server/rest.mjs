// Minimal Parse REST client. Used by the scripts and tests so they talk to the server like a real client.
export function rest({ serverURL, appId, jsKey, masterKey }) {
  async function call(method, path, body, { session, master } = {}) {
    const res = await fetch(serverURL + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json', 'X-Parse-Application-Id': appId,
        ...(master ? { 'X-Parse-Master-Key': masterKey } : { 'X-Parse-Javascript-Key': jsKey }),
        ...(session ? { 'X-Parse-Session-Token': session } : {}),
      },
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = { error: text.slice(0, 300) }; }
    if (!res.ok) throw Object.assign(new Error(json.error || json.message || `HTTP ${res.status}`), { code: json.code, status: res.status });
    return json;
  }
  const where = (w, extra = {}) => `?${new URLSearchParams({ where: JSON.stringify(w), limit: '1000', ...extra })}`;
  return {
    call,
    run: async (name, params = {}, session) => (await call('POST', `/functions/${name}`, params, { session })).result,
    signUp: (email, password, displayName) => call('POST', '/users', { username: email, email, password, displayName }),
    logIn: (username, password) => call('POST', '/login', { username, password }),
    find: async (className, w = {}, opts = { master: true }) => (await call('GET', `/classes/${className}${where(w)}`, undefined, opts)).results,
  };
}
