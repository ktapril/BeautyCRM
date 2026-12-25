/**
 * Публичная поверхность API-слоя.
 *
 * http.ts сюда не входит: apiFetch, sendJson и API_URL остаются внутренними,
 * как и в прежнем монолитном api.ts. Набор имён совпадает с ним один в один.
 */
export * from './auth'
export * from './clients'
export * from './appointments'
export * from './masters'
export * from './staff'
export * from './salon'
export * from './services'
export * from './schedule'
export * from './client-cabinet'