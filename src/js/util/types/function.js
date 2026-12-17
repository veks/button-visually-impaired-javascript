/**
 * Проверяет, является ли значение функцией, включая async-функции, генераторы и классы.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — функция.
 */
const isFunction = term => typeof term === 'function'

export { isFunction }
