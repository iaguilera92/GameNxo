const p = new Proxy(function () {}, { get: (t, k) => (k === 'prototype' ? {} : p), apply: () => p, construct: () => p });
export default p;