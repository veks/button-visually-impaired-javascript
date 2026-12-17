/**
 * Проверки типов: type guard'ы для значений конфигурации и DOM.
 * @module util/types
 */
export { isArray } from './array'
export { isBoolean } from './boolean'
export { isEmpty } from './empty'
export { isFunction } from './function'
export { isError } from './is-error'
export { isNull, nonNullable } from './is-null'
export { isGlobalDefined, isUndefined } from './is-undefined'
export { isFiniteNumber, isNumber } from './number'
export { hasOwn, isDomElement, isObject, isObjectLike, objectHasProp, objectOmit } from './object'
export { isString } from './string'
