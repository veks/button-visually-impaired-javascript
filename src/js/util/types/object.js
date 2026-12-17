import { isArray } from './array'
import { isNull, nonNullable } from './is-null'
import { isGlobalDefined } from './is-undefined'

/**
 * Проверяет, является ли значение обычным объектом `{}`.
 *
 * Не подходят `null`, массивы, `Date`, `RegExp`, DOM-элементы и объекты с другим прототипом.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — plain object.
 */
const isObject = term => !isNull(term) && typeof term === 'object' && term.constructor === Object && !isArray(term)

/**
 * Проверяет, является ли значение объектом, кроме `null` и массива.
 *
 * Подходят экземпляры классов, `Proxy` и объекты без прототипа.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — не-null объект и не массив.
 */
const isObjectLike = term => !isNull(term) && typeof term === 'object' && !isArray(term)

/**
 * Проверяет наличие свойства у plain object, включая унаследованные.
 * @param {*} value - Проверяемое значение.
 * @param {PropertyKey} prop - Имя свойства.
 * @returns {boolean} `true`, если value — plain object и свойство в нём есть.
 */
const objectHasProp = (value, prop) => isObject(value) && prop in value

/**
 * Проверяет собственное, не унаследованное свойство. Безопасна для `null` и `undefined`.
 * @param {*} target - Проверяемое значение.
 * @param {PropertyKey} key - Имя свойства.
 * @returns {boolean} `true`, если свойство собственное.
 */
const hasOwn = (target, key) => nonNullable(target) && Object.prototype.hasOwnProperty.call(target, key)

/**
 * Проверяет, является ли значение DOM-элементом `Element`.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — элемент документа.
 */
const isDomElement = term => nonNullable(term) && isGlobalDefined('Element') && term instanceof globalThis.Element

/**
 * Возвращает копию объекта без одного собственного свойства. Исходный объект не меняется.
 * @param {Object} source - Исходный объект.
 * @param {PropertyKey} key - Исключаемое свойство.
 * @returns {Object} Новый объект без указанного свойства.
 */
const objectOmit = (source, key) => {
  const rest = { ...source }

  delete rest[key]

  return rest
}

export {
  hasOwn,
  isDomElement,
  isObject,
  isObjectLike,
  objectHasProp,
  objectOmit,
}
