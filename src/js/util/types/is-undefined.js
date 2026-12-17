/**
 * Проверяет, является ли значение `undefined`.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — `undefined`.
 */
const isUndefined = term => term === undefined

/**
 * Проверяет, есть ли глобальное имя в `globalThis`.
 *
 * Прямое обращение к необъявленному имени бросает `ReferenceError`, поэтому смотрим свойство `globalThis`.
 * @param {string} name - Имя глобальной переменной, например `ResizeObserver`.
 * @returns {boolean} `true`, если имя объявлено и его значение не `undefined`.
 */
const isGlobalDefined = name => !isUndefined(globalThis[name])

export { isGlobalDefined, isUndefined }
