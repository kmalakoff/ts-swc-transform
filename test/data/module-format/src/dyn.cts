module.exports = {
  loadCommonJS: () => import('./assigned.cts'),
  loadESM: () => import('./esm.mts'),
};
