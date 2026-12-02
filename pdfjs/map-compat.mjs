// PDF.js uses these methods in the document and in its separate worker realm.
for (const Collection of [Map, WeakMap]) {
  const {has, get, set} = Collection.prototype;
  const methods = {
    getOrInsert(key, value) {
      if (has.call(this, key)) return get.call(this, key);
      set.call(this, key, value);
      return value;
    },
    getOrInsertComputed(key, compute) {
      if (typeof compute !== 'function') throw new TypeError('Expected a function');
      if (has.call(this, key)) return get.call(this, key);
      if (Collection === WeakMap && Object(key) !== key) {
        // Let the engine validate primitive keys, including non-registered symbols.
        const probe = new WeakMap();
        set.call(probe, key, true);
      }
      const value = compute(key === 0 ? 0 : key);
      set.call(this, key, value);
      return value;
    }
  };
  for (const [name, value] of Object.entries(methods)) {
    if (typeof Collection.prototype[name] !== 'function') {
      Object.defineProperty(Collection.prototype, name, {value, writable:true, configurable:true});
    }
  }
}
