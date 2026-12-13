const storageKey = 'gk_recently_viewed_models'
const limit = 6

export function readRecentlyViewed() {
  try {
    const models = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    return Array.isArray(models)
      ? models.filter(model => typeof model?.id === 'string' && typeof model.name === 'string').slice(0, limit)
      : []
  } catch {
    return []
  }
}

export function rememberViewedModel(model) {
  if (!model?.id || !model.name) return
  try {
    const models = readRecentlyViewed().filter(item => item.id !== model.id)
    window.localStorage.setItem(storageKey, JSON.stringify([
      { id: model.id, name: model.name, image: model.image ?? model.images?.[0] ?? null },
      ...models,
    ].slice(0, limit)))
  } catch {
    // Browsing still works when local storage is unavailable.
  }
}
