import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

const languages = fs.readdirSync(path.resolve('src/js/i18n/locales')).filter(file => file.endsWith('.json')).map(file => file.replace('.json', '')).sort()
const themes = ['white', 'black', 'blue', 'brown', 'green']
const formControls = ['#sc-check', '#sc-radio', '#sc-date', '#sc-range', '#sc-color', '#sc-file', '#sc-progress', '#sc-meter']
const embeddedElements = ['audio', 'canvas', 'embed', 'iframe', 'object', 'video']

/**
 * Открывает демо-страницу и включает режим. Страница создаёт плагин только с настройками по умолчанию,
 * поэтому `options` пересоздают его с другими настройками.
 * @param {import('@playwright/test').Page} page - Страница теста.
 * @param {Object|null} [options=null] - Параметры конструктора `Bvi`.
 * @returns {Promise<void>}
 */
const enableBvi = async (page, options = null) => {
  await page.goto('/test/')

  if (options) {
    await page.evaluate(options => {
      window.bvi.destroy()
      window.bvi = new isvek.Bvi({ target: '.bvi-open', fontSize: 14, ...options })
    }, options)
  }

  await page.locator('.bvi-open').first().click()
  await expect(page.locator('.bvi-panel')).toBeVisible()
}

const openSettings = async page => {
  await page.locator('[data-bvi="modal"]').click()
  await expect(page.locator('.bvi-modal')).toHaveClass(/show/)
}

test.describe('Плагин Button visually impaired', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies()
  })

  test('создаёт доступную панель с крупными кнопками для касания', async ({ page }) => {
    await enableBvi(page)

    const panel = page.locator('.bvi-panel')
    await expect(panel).toHaveAttribute('role', 'region')
    await expect(panel).toHaveAttribute('aria-label', /./)
    await expect(panel.locator('[role="group"]')).toHaveCount(9)
    await expect(panel.locator('.bvi-link[aria-label]')).toHaveCount(15)

    const undersizedControls = await panel.locator('.bvi-blocks > .bvi-block > .bvi-link').evaluateAll(elements => elements.filter(element => {
      const { height, width } = element.getBoundingClientRect()

      return height < 44 || width < 44
    }).map(element => element.className))

    expect(undersizedControls).toEqual([])
  })

  test('применяет каждую цветовую схему и не прячет нативные элементы форм', async ({ page }) => {
    await enableBvi(page)

    for (const theme of themes) {
      await page.locator(`.bvi-theme-${theme}`).click()
      await expect(page.locator('.bvi-body')).toHaveAttribute('data-bvi-theme', theme)

      for (const selector of formControls) {
        await expect(page.locator(selector)).toBeVisible()
      }

      const controls = await page.locator('#sc-check, #sc-radio').evaluateAll(elements => elements.map(element => {
        const style = getComputedStyle(element)

        return {
          border: parseFloat(style.borderTopWidth),
          marker: getComputedStyle(element, '::before').transform,
        }
      }))

      expect(controls.every(control => control.border >= 2 && control.marker !== 'none')).toBe(true)
    }
  })

  test('оставляет читаемыми все элементы форм демо-страницы в каждой цветовой схеме', async ({ page }) => {
    await enableBvi(page)

    for (const theme of themes) {
      await page.locator(`.bvi-theme-${theme}`).click()
      await expect(page.locator('.bvi-body')).toHaveAttribute('data-bvi-theme', theme)
      await page.waitForFunction(() => document.getAnimations().length === 0)
      const result = await page.locator('#all-forms').evaluate(form => {
        const parse = color => color.match(/[\d.]+/g).map(Number)
        const channel = value => {
          const v = value / 255

          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
        }
        const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
        const background = element => {
          for (let node = element; node; node = node.parentElement) {
            const [r, g, b, a = 1] = parse(getComputedStyle(node).backgroundColor)

            if (a > 0.5) {
              return [r, g, b]
            }
          }

          return [255, 255, 255]
        }
        const selector = [
          'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="image"]):not([type="hidden"])',
          'select', 'textarea', 'button', '.btn',
        ].join(', ')

        const controls = Array.from(form.querySelectorAll(selector))
          .filter(element => !element.matches(':disabled') && element.getBoundingClientRect().width > 0)
        const failures = controls
          .map(element => {
            const [r, g, b] = parse(getComputedStyle(element).color)
            const [light, dark] = [luminance([r, g, b]), luminance(background(element))].sort((a, b) => b - a)

            return { id: element.id || element.className, ratio: Number(((light + 0.05) / (dark + 0.05)).toFixed(2)) }
          })
          .filter(control => control.ratio < 3)

        return { checked: controls.length, failures }
      })
      expect(result.checked, `тема ${theme}`).toBeGreaterThan(25)
      expect(result.failures, `тема ${theme}`).toEqual([])
    }
  })

  test('переключает режимы изображений и показывает подписи вместо скрытых картинок', async ({ page }) => {
    await enableBvi(page)

    const image = page.locator('#sc-img-alt')
    await page.locator('.bvi-images-on').click()
    await expect(image).toHaveClass(/bvi-img/)
    await expect(image).toBeVisible()

    await page.locator('.bvi-images-off').click()
    await expect(image).toBeHidden()
    await expect(page.locator('#sc-img-alt + .bvi-img-caption')).toBeVisible()

    await expect(page.locator('#sc-img-decor + .bvi-img-caption')).toHaveCount(0)
    await expect(page.locator('#sc-img-noalt + .bvi-img-caption')).toHaveAttribute('data-bvi-caption', 'Изображение без описания')
    await expect(page.locator('#sc-img-alt + .bvi-img-caption')).toHaveAttribute('data-bvi-caption', 'Изображение: Красный прямоугольник')
    await expect(page.locator('#sc-img-nostyle')).not.toHaveClass(/bvi-img/)
    await expect(page.locator('#sc-img-nostyle')).toBeVisible()

    await page.locator('.bvi-images-grayscale').click()
    await expect(page.locator('.bvi-body')).toHaveAttribute('data-bvi-images', 'grayscale')
    expect(await image.evaluate(img => getComputedStyle(img).filter)).toBe('grayscale(1)')
  })

  test('включает и выключает встроенные элементы из настроек', async ({ page }) => {
    await enableBvi(page)
    await page.evaluate(() => {
      const figure = document.createElement('figure')
      figure.id = 'media-figure'
      const frame = document.createElement('iframe')
      frame.title = 'Медиа во figure'
      frame.width = '160'
      frame.height = '40'
      figure.append(frame)
      document.querySelector('#sc-embeds').append(figure)
    })
    await expect(page.locator('#sc-figure')).toBeVisible()
    await expect(page.locator('#media-figure')).toBeHidden()
    await expect(page.locator('#sc-iframe')).toBeHidden()
    await expect(page.locator('#sc-video')).toBeHidden()
    await openSettings(page)

    await page.locator('.bvi-built-elements-on').click()
    await expect(page.locator('.bvi-body')).toHaveAttribute('data-bvi-builtelements', 'true')

    for (const selector of embeddedElements) {
      await expect(page.locator(selector).first()).toBeVisible()
    }

    await expect(page.locator('#media-figure')).toBeVisible()
    await page.locator('.bvi-built-elements-off').click()
    await expect(page.locator('.bvi-body')).toHaveAttribute('data-bvi-builtelements', 'false')

    for (const selector of ['iframe', 'video']) {
      await expect(page.locator(selector).first()).toBeHidden()
    }

    await expect(page.locator('#media-figure')).toBeHidden()
    await expect(page.locator('#sc-figure')).toBeVisible()
  })

  test('панель повторяет цветовую схему сайта и остаётся контрастной: текст, рамки, иконки, зазоры', async ({ page }) => {
    await enableBvi(page)

    for (const theme of themes) {
      await page.locator(`.bvi-theme-${theme}`).click()
      await expect(page.locator('.bvi-body')).toHaveAttribute('data-bvi-theme', theme)
      await page.waitForFunction(() => document.getAnimations().length === 0)

      const report = await page.locator('.bvi-panel').evaluate((panel, theme) => {
        const parse = color => color.match(/[\d.]+/g).map(Number)
        const channel = value => {
          const v = value / 255

          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
        }
        const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
        const ratio = (first, second) => {
          const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a)

          return (light + 0.05) / (dark + 0.05)
        }
        const rgb = color => parse(color).slice(0, 3)
        const probe = document.createElement('div')

        probe.style.backgroundColor = `var(--bvi-theme-${theme}-bg)`
        document.body.append(probe)

        const themeBackground = rgb(getComputedStyle(probe).backgroundColor)

        probe.remove()

        const panelBackground = rgb(getComputedStyle(panel).backgroundColor)
        const buttons = Array.from(panel.querySelectorAll('.bvi-menu .bvi-link:not([class*="bvi-theme-"])'))
        const rects = buttons.map(button => button.getBoundingClientRect())
        let gap = Infinity

        rects.forEach((first, i) => rects.forEach((second, j) => {
          if (i < j && first.top < second.bottom && second.top < first.bottom) {
            gap = Math.min(gap, Math.max(first.left - second.right, second.left - first.right))
          }
        }))

        return {
          count: buttons.length,
          gap,
          panelDiffersFromScheme: ratio(panelBackground, themeBackground) > 1.01,
          minFont: Math.min(...buttons.map(button => parseFloat(getComputedStyle(button).fontSize))),
          text: Math.min(...buttons.map(button => {
            const style = getComputedStyle(button)

            return ratio(rgb(style.color), rgb(style.backgroundColor))
          })),
          border: Math.min(...buttons.filter(button => !button.classList.contains('active')).map(button => {
            const style = getComputedStyle(button)

            return Math.min(ratio(rgb(style.borderTopColor), panelBackground), ratio(rgb(style.borderTopColor), rgb(style.backgroundColor)))
          })),
          icon: Math.min(...Array.from(panel.querySelectorAll('.bvi-menu .bvi-images')).map(icon => {
            const color = getComputedStyle(icon).backgroundColor

            return color === 'rgba(0, 0, 0, 0)' ? 0 : ratio(rgb(color), rgb(getComputedStyle(icon.closest('.bvi-link')).backgroundColor))
          })),
        }
      }, theme)

      expect(report.count, `тема ${theme}`).toBeGreaterThan(8)
      expect(report.panelDiffersFromScheme, `панель не совпала со схемой ${theme}`).toBe(false)
      expect(report.minFont, `размер текста кнопок, тема ${theme}`).toBeGreaterThanOrEqual(16)
      expect(report.gap, `зазор между кнопками, тема ${theme}`).toBeGreaterThanOrEqual(8)
      expect(report.text, `контраст текста кнопок, тема ${theme}`).toBeGreaterThanOrEqual(4.5)
      expect(report.border, `контраст рамки кнопок, тема ${theme}`).toBeGreaterThanOrEqual(3)
      expect(report.icon, `контраст иконок, тема ${theme}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  test('закреплённая панель не перекрывает цель перехода по якорю', async ({ page }) => {
    await enableBvi(page)
    await page.addStyleTag({ content: 'html { scroll-behavior: auto !important }' })
    await page.evaluate(() => scrollTo(0, 3000))

    const panel = page.locator('.bvi-panel')
    await expect(panel).toHaveClass(/bvi-fixed-top/)

    const offset = await page.evaluate(() => document.documentElement.style.getPropertyValue('--bvi-panel-offset'))
    const panelHeight = (await panel.boundingBox()).height
    expect(parseFloat(offset)).toBeCloseTo(panelHeight, 0)

    await page.evaluate(() => {
      location.hash = 'sc-nav'
    })

    const navTop = await page.locator('#sc-nav').evaluate(nav => nav.getBoundingClientRect().top)
    expect(navTop, 'якорь должен оказаться ниже закреплённой панели').toBeGreaterThanOrEqual(panelHeight - 1)

    await page.evaluate(() => window.bvi.destroy())
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--bvi-panel-offset'))).toBe('')
  })

  test('меняет интервалы и шрифт, а сброс возвращает значения по умолчанию', async ({ page }) => {
    await enableBvi(page, { speech: true })
    const body = page.locator('.bvi-body')

    await page.locator('.bvi-theme-black').click()
    await page.locator('.bvi-font-size-plus').click()
    await page.locator('.bvi-images-off').click()
    await page.locator('.bvi-speech-off').click()
    await expect(page.locator('.bvi-speech-link')).toHaveCount(0)

    await openSettings(page)
    await page.locator('.bvi-letter-spacing-big').click()
    await page.locator('.bvi-line-height-big').click()
    await page.locator('.bvi-font-family-times').click()
    await expect(body).toHaveAttribute('data-bvi-theme', 'black')
    await expect(body).toHaveAttribute('data-bvi-fontsize', '15')
    await expect(body).toHaveAttribute('data-bvi-images', 'false')
    await expect(body).toHaveAttribute('data-bvi-letterspacing', 'big')
    await expect(body).toHaveAttribute('data-bvi-lineheight', 'big')
    await expect(body).toHaveAttribute('data-bvi-fontfamily', 'times')

    await page.locator('.bvi-reset').click()
    await expect(body).toHaveAttribute('data-bvi-theme', 'white')
    await expect(body).toHaveAttribute('data-bvi-fontsize', '14')
    await expect(body).toHaveAttribute('data-bvi-images', 'grayscale')
    await expect(body).toHaveAttribute('data-bvi-letterspacing', 'normal')
    await expect(body).toHaveAttribute('data-bvi-lineheight', 'normal')
    await expect(body).toHaveAttribute('data-bvi-fontfamily', 'arial')
    await expect(body).toHaveAttribute('data-bvi-speech', 'true')
    await expect(page.locator('.bvi-speech-link').first()).toBeVisible()
  })

  test('увеличивает и уменьшает размер шрифта и отмечает активную кнопку', async ({ page }) => {
    await enableBvi(page)

    const body = page.locator('.bvi-body')
    await page.locator('.bvi-font-size-plus').click()
    await expect(body).toHaveAttribute('data-bvi-fontsize', '15')
    await expect(page.locator('.bvi-font-size-plus')).toHaveClass(/active/)

    await page.locator('.bvi-font-size-minus').click()
    await expect(body).toHaveAttribute('data-bvi-fontsize', '14')
    await page.evaluate(() => {
      const heading = document.createElement('h1')
      heading.id = 'top-h1'
      heading.textContent = 'Прямой потомок'
      document.querySelector('.bvi-body').prepend(heading)
    })
    expect(await page.locator('#sc-own-font').evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBe(14)
    expect(await page.locator('#sc-h1').evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBe(21)
    expect(await page.locator('#top-h1').evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBe(21)

    await page.evaluate(() => { document.cookie = 'bvi_fontSize=;path=/;expires=Thu, 01 Jan 1970 00:00:01 GMT' })
    await page.locator('.bvi-font-size-plus').click()
    await expect(body).toHaveAttribute('data-bvi-fontsize', '15')
  })

  test('не отменяет переход по ссылке в настройках и закрывает окно по подложке', async ({ page }) => {
    await enableBvi(page)
    await openSettings(page)
    expect(await page.locator('.bvi-copyright').evaluate(element => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      element.dispatchEvent(event)
      return event.defaultPrevented
    })).toBe(false)
    await page.locator('.bvi-modal').click({ position: { x: 1, y: 1 } })
    await expect(page.locator('.bvi-modal')).not.toHaveClass(/show/)
  })

  test('исключает потомков bvi-no-styles и новые изображения', async ({ page }) => {
    await enableBvi(page)
    await page.locator('.bvi-theme-black').click()
    const result = await page.evaluate(() => {
      const block = document.createElement('div')
      block.className = 'bvi-no-styles'
      block.innerHTML = '<p style="background: rgb(255, 0, 0)">Текст</p><img alt="Тест">'
      document.querySelector('.bvi-body').append(block)
      return getComputedStyle(block.querySelector('p')).backgroundColor
    })
    expect(result).toBe('rgb(255, 0, 0)')
    await expect(page.locator('.bvi-no-styles img')).not.toHaveClass(/bvi-img/)
    await page.evaluate(() => {
      const image = document.createElement('img')
      image.id = 'excluded-image'
      image.className = 'bvi-no-styles'
      image.alt = 'Картинка с классом'
      document.querySelector('.bvi-body').append(image)
    })
    await expect(page.locator('#excluded-image')).not.toHaveClass(/bvi-img/)
    await expect(page.locator('#excluded-image + .bvi-img-caption')).toHaveCount(0)
    await page.evaluate(() => {
      const image = document.createElement('img')
      image.id = 'dynamic-image'
      image.alt = 'Новая картинка'
      document.querySelector('.bvi-body').append(image)
    })
    await expect(page.locator('#dynamic-image')).toHaveClass(/bvi-img/)
    await expect(page.locator('#dynamic-image + .bvi-img-caption')).toHaveCount(1)
    await page.evaluate(() => {
      const picture = document.createElement('picture')
      picture.id = 'dyn-picture'
      const image = document.createElement('img')
      image.alt = 'В picture'
      picture.append(image)
      document.querySelector('.bvi-body').append(picture)
    })
    await expect(page.locator('#dyn-picture + .bvi-img-caption')).toHaveCount(1)
    await expect(page.locator('#dyn-picture .bvi-img-caption')).toHaveCount(0)
  })

  test('сохраняет узлы и обработчики при подсветке речи', async ({ page }) => {
    await enableBvi(page)
    const result = await page.evaluate(() => {
      const speech = window.bvi._speech
      const block = document.createElement('div')
      block.innerHTML = '<a href="#">Привет мир</a>'
      document.querySelector('.bvi-body').append(block)
      const link = block.querySelector('a')
      let clicks = 0
      link.addEventListener('click', event => { event.preventDefault(); clicks++ })
      speech._prepareHighlighting(block)
      const highlighted = block.querySelectorAll('.bvi-speech-word').length
      speech._restoreHighlightedText(block)
      link.click()
      return { sameLink: block.querySelector('a') === link, clicks, highlighted, html: block.innerHTML }
    })
    expect(result).toEqual({ sameLink: true, clicks: 1, highlighted: 2, html: '<a href="#">Привет мир</a>' })
  })

  test('проверяет значения конфигурации и границы фрагментов речи', async ({ page }) => {
    await enableBvi(page)
    const result = await page.evaluate(() => {
      const errors = ['whitesmoke', ''].map((value, index) => {
        try {
          new isvek.Bvi(index ? { target: value } : { theme: value })
          return null
        } catch (error) {
          return error.name
        }
      })
      const speech = window.bvi._speech
      const chunks = speech._splitText('Первое предложение. ' + 'Второе слово '.repeat(12))
      speech._playback = { position: 7, text: 'Привет мир тест' }
      return { errors, chunksValid: chunks.every(chunk => chunk.text && !/^\s/.test(chunk.text) && chunk.text[0] !== ' '), resume: speech._getResumePosition() }
    })
    expect(result).toEqual({ errors: ['TypeError', 'TypeError'], chunksValid: true, resume: 7 })
  })

  test('переключает кнопки озвучки и не пересоздаёт ссылку внутри блока', async ({ page }) => {
    await enableBvi(page, { speech: true })
    await page.evaluate(() => {
      const state = { speaking: false, paused: false, pending: false }
      const synth = window.speechSynthesis

      window.__speechCalls = []

      const define = key => {
        try {
          Object.defineProperty(synth, key, {
            configurable: true,
            get: () => state[key],
            set: value => {
              state[key] = value
            },
          })
        } catch (error) {
          // У нативного синтезатора свойство может быть ненастраиваемым.
        }
      }

      define('speaking')
      define('paused')
      define('pending')
      synth.speak = utter => {
        window.__speechCalls.push('speak')
        state.speaking = true
        state.paused = false
        state.pending = false

        if (typeof utter.onstart === 'function') {
          utter.onstart()
        }
      }
      synth.pause = () => {
        window.__speechCalls.push('pause')
        state.paused = true
      }
      synth.resume = () => {
        window.__speechCalls.push('resume')
        state.paused = false
        state.speaking = true
      }
      synth.cancel = () => {
        window.__speechCalls.push('cancel')
        state.speaking = false
        state.paused = false
        state.pending = false
      }
      window.bvi._speech.stopStatusTimer()

      const text = document.querySelector('#sc-speech-2 .bvi-speech-text')
      const link = document.createElement('a')

      link.id = 'speech-link-keep'
      link.href = '#sc-speech-2'
      link.textContent = ' ссылка'
      text.append(link)
      window.__speechLink = link
    })

    const block = page.locator('#sc-speech-2')

    await block.locator('.bvi-speech-play').click()
    await expect(block.locator('.bvi-speech-play')).toBeDisabled()
    await expect(block.locator('.bvi-speech-pause')).toBeEnabled()
    await expect(block.locator('.bvi-speech-resume')).toBeDisabled()
    await expect(block.locator('.bvi-speech-stop')).toBeEnabled()

    await block.locator('.bvi-speech-pause').click()
    await expect(block.locator('.bvi-speech-pause')).toBeDisabled()
    await expect(block.locator('.bvi-speech-resume')).toBeEnabled()
    await expect(block.locator('.bvi-speech-stop')).toBeEnabled()

    await block.locator('.bvi-speech-resume').click()
    await expect(block.locator('.bvi-speech-pause')).toBeEnabled()
    await expect(block.locator('.bvi-speech-resume')).toBeDisabled()

    await block.locator('.bvi-speech-stop').click()
    await expect(block.locator('.bvi-speech-play')).toBeEnabled()
    await expect(block.locator('.bvi-speech-pause')).toBeDisabled()
    await expect(block.locator('.bvi-speech-resume')).toBeDisabled()
    await expect(block.locator('.bvi-speech-stop')).toBeDisabled()

    const kept = await page.evaluate(() => ({
      contains: document.contains(window.__speechLink),
      calls: window.__speechCalls,
    }))

    expect(kept.contains).toBe(true)
    expect(kept.calls).toContain('speak')
    expect(kept.calls).toContain('pause')
    expect(kept.calls).toContain('cancel')
  })

  test('восстанавливает чужой элемент и прекращает очередь после ошибки синтезатора', async ({ page }) => {
    await enableBvi(page, { speech: true })
    const result = await page.evaluate(() => {
      const speech = window.bvi._speech
      const element = document.createElement('div')
      const link = document.createElement('a')

      link.textContent = 'Чужой текст'
      element.append(link)
      document.querySelector('.bvi-body').append(element)
      window.speechSynthesis.speak = () => {}
      speech.speak('Чужой текст', element, true)

      const split = element.querySelectorAll('.bvi-speech-word').length > 0

      speech.speak('дальше', null, false)

      let calls = 0

      window.speechSynthesis.speak = () => {
        calls += 1
        throw new Error('fail')
      }
      speech.speak(`${'Один. '.repeat(30)}`, null, false)

      return {
        split,
        words: element.querySelectorAll('.bvi-speech-word').length,
        same: element.querySelector('a') === link,
        calls,
      }
    })

    expect(result).toEqual({ split: true, words: 0, same: true, calls: 1 })
  })

  test('кнопка обычной версии возвращает страницу и удаляет cookie', async ({ page }) => {
    await enableBvi(page)
    const panelCookie = (await page.context().cookies()).find(cookie => cookie.name === 'bvi_panelActive')

    expect(panelCookie.expires).toBeGreaterThan(Date.now() / 1000 + 29 * 24 * 60 * 60)
    await page.locator('[data-bvi="close"]').click()
    await expect(page.locator('.bvi-panel')).toHaveCount(0)
    await expect(page.locator('.bvi-body')).toHaveCount(0)
    await expect(page.locator('.bvi-open').first()).toBeVisible()
    expect((await page.context().cookies()).filter(cookie => cookie.name.startsWith('bvi_'))).toEqual([])
  })

  test('учитывает panelFixed, panelHide и reload', async ({ page }) => {
    await enableBvi(page, { panelFixed: false })
    await page.evaluate(() => scrollTo(0, 3000))
    await expect(page.locator('.bvi-panel')).not.toHaveClass(/bvi-fixed-top/)
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--bvi-panel-offset'))).toBe('')

    await page.context().clearCookies()
    await page.goto('/test/')
    await page.evaluate(() => {
      window.bvi.destroy()
      window.bvi = new isvek.Bvi({ target: '.bvi-open', fontSize: 14, panelHide: true })
    })
    await page.locator('.bvi-open').first().click()
    await expect(page.locator('.bvi-panel')).toBeHidden()
    await expect(page.locator('[data-bvi="panel-show"]')).toBeVisible()

    await page.context().clearCookies()
    await page.goto('/test/')
    await page.evaluate(() => {
      window.bvi.destroy()
      window.bvi = new isvek.Bvi({ target: '.bvi-open', fontSize: 14, reload: true })
    })
    await page.locator('.bvi-open').first().click()
    await expect(page.locator('.bvi-panel')).toBeVisible()
    await page.evaluate(() => {
      window.__marker = true
    })
    const reloaded = page.waitForFunction(() => window.__marker !== true)
    await page.locator('[data-bvi="close"]').click()
    await reloaded
    await expect(page.locator('.bvi-panel')).toHaveCount(0)
    await expect(page.locator('.bvi-body')).toHaveCount(0)
  })

  test('сохраняет выбранный голос в cookie', async ({ page }) => {
    await page.goto('/test/')
    await page.evaluate(() => {
      window.speechSynthesis.getVoices = () => [{ name: 'Анна', lang: 'ru-RU', voiceURI: 'anna-ru' }]
    })
    await page.locator('.bvi-open').first().click()
    await expect(page.locator('.bvi-panel')).toBeVisible()
    await openSettings(page)
    await expect(page.locator('#bvi-speech-voice option[value="anna-ru"]')).toHaveCount(1)
    await page.locator('#bvi-speech-voice').selectOption('anna-ru')
    await expect.poll(() => page.evaluate(() => document.cookie)).toContain('bvi_speechVoice=anna-ru')
  })

  test('удерживает фокус в окне настроек, закрывает по Escape и возвращает фокус на кнопку открытия', async ({ page }) => {
    await enableBvi(page)

    const opener = page.locator('[data-bvi="modal"]')
    await opener.focus()
    await opener.click()
    await expect(page.locator('.bvi-modal-close')).toBeFocused()

    await page.locator('.bvi-reset').focus()
    await page.keyboard.press('Tab')
    await expect(page.locator('.bvi-modal-dismiss')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.locator('.bvi-modal-close')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator('.bvi-modal')).not.toHaveClass(/show/)
    await expect(opener).toBeFocused()
  })

  test('поддерживает навигацию стрелками, скрытие и показ панели', async ({ page }) => {
    await enableBvi(page)

    const firstControl = page.locator('.bvi-font-size-minus')
    await firstControl.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.bvi-font-size-plus')).toBeFocused()
    await page.keyboard.press('Home')
    await expect(firstControl).toBeFocused()
    await page.keyboard.press('End')
    await expect(page.locator('[data-bvi="panel-hide"]')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(firstControl).toBeFocused()

    await page.locator('[data-bvi="panel-hide"]').click()
    await expect(page.locator('.bvi-panel')).toHaveClass(/bvi-panel-hide/)
    await expect(page.locator('[data-bvi="panel-show"]')).toHaveClass(/bvi-show/)
    await page.locator('[data-bvi="panel-show"]').click()
    await expect(page.locator('.bvi-panel')).not.toHaveClass(/bvi-panel-hide/)
  })

  test('destroy() удаляет разметку панели и состояние страницы', async ({ page }) => {
    await enableBvi(page)
    await page.evaluate(() => window.bvi.destroy())

    await expect(page.locator('.bvi-panel')).toHaveCount(0)
    await expect(page.locator('.bvi-link-fixed-top')).toHaveCount(0)
    await expect(page.locator('.bvi-body')).toHaveCount(0)
    await expect(page.locator('.bvi-open').first()).toBeVisible()
  })

  test('закрывает окно настроек кнопкой «Закрыть» в подвале', async ({ page }) => {
    await enableBvi(page)
    await openSettings(page)

    const footer = page.locator('.bvi-modal-footer')
    await expect(footer.locator('.bvi-reset')).toBeVisible()
    await footer.locator('.bvi-modal-dismiss').click()
    await expect(page.locator('.bvi-modal')).not.toHaveClass(/show/)
    await expect(page.locator('[data-bvi="modal"]')).toBeFocused()
  })

  test('скругляет все .bvi-link одинаково: в панели, в тексте страницы и у кнопки «Показать панель»', async ({ page }) => {
    await enableBvi(page, { speech: true })

    const radius = selector => page.locator(selector).first().evaluate(element => getComputedStyle(element).borderTopLeftRadius)
    const expected = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.borderTopLeftRadius = getComputedStyle(document.documentElement).getPropertyValue('--bvi-link-radius')
      document.body.append(probe)
      const value = getComputedStyle(probe).borderTopLeftRadius
      probe.remove()

      return value
    })

    expect(expected).not.toBe('0px')
    expect(await radius('.bvi-font-size-plus')).toBe(expected)
    expect(await radius('.bvi-speech-play')).toBe(expected)

    await page.locator('[data-bvi="panel-hide"]').click()
    await expect(page.locator('[data-bvi="panel-show"]')).toBeVisible()
    expect(await radius('[data-bvi="panel-show"]')).toBe(expected)
  })

  test('показывает интерфейс на каждом поддерживаемом языке и отклоняет неизвестный', async ({ page }) => {
    const labels = {
      'ru-RU': 'Версия сайта для слабовидящих',
      'en-US': 'Version of the site for visually impaired',
      'es-ES': 'Versión del sitio para personas con discapacidad visual',
      'de-DE': 'Version der Website für Sehbehinderte',
      'fr-FR': 'Version du site pour les malvoyants',
      'pt-BR': 'Versão do site para pessoas com deficiência visual',
      'it-IT': 'Versione del sito per ipovedenti',
      'tr-TR': 'Sitenin görme engelliler için sürümü',
      'pl-PL': 'Wersja strony dla osób słabowidzących',
      'zh-CN': '网站视障辅助版',
      'ja-JP': '視覚障がい者向けサイト版',
    }

    for (const [lang, label] of Object.entries(labels)) {
      await enableBvi(page, { lang })
      await expect(page.locator('.bvi-panel'), lang).toHaveAttribute('aria-label', label)
      await expect(page.locator('.bvi-menu-toggle span'), lang).toHaveText(/./)
      await page.context().clearCookies()
    }

    const error = await page.evaluate(() => {
      try {
        new isvek.Bvi({ target: '.bvi-open', lang: 'xx-XX' })

        return null
      } catch (error) {
        return error.message
      }
    })

    expect(error).toContain('"lang"')
  })

  test('подбирает голос синтезатора: точный регион важнее порядка, затем тот же язык, иначе выбор за браузером', async ({ page }) => {
    const cases = [
      { lang: 'pt-BR', voices: ['pt-PT', 'pt-BR'], expected: 'pt-BR' },
      { lang: 'zh-CN', voices: ['zh-HK', 'zh-TW', 'zh-CN'], expected: 'zh-CN' },
      { lang: 'en-US', voices: ['en-GB', 'en_US'], expected: 'en_US' },
      { lang: 'pt-BR', voices: ['fr-FR', 'pt-PT'], expected: 'pt-PT' },
      { lang: 'de-DE', voices: ['fr-FR', 'ru-RU'], expected: null },
    ]

    for (const { lang, voices, expected } of cases) {
      await enableBvi(page, { lang })

      const result = await page.evaluate(({ voices }) => {
        window.SpeechSynthesisUtterance = class {
          constructor (text) {
            this.text = text
          }
        }
        window.speechSynthesis.getVoices = () => voices.map(code => ({ lang: code, name: code, voiceURI: code }))

        const utterance = window.bvi._speech._createUtterance('Текст')

        return { voice: utterance.voice ? utterance.voice.lang : null, lang: utterance.lang }
      }, { voices })

      expect(result.voice, `${lang} среди ${voices.join(', ')}`).toBe(expected)
      expect(result.lang, lang).toBe(expected || lang)
      await page.context().clearCookies()
    }
  })

  test('учитывает опцию copyright', async ({ page }) => {
    await enableBvi(page, { copyright: false })
    await openSettings(page)
    await expect(page.locator('.bvi-copyright')).toHaveCount(0)
  })

  test('не создаёт горизонтальной прокрутки на поддерживаемых ширинах экрана', async ({ page }) => {
    for (const [width, height] of [[320, 640], [375, 667], [768, 1024], [1024, 768], [1440, 900]]) {
      await page.setViewportSize({ width, height })
      await enableBvi(page)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await page.context().clearCookies()
    }
  })

  test('панель помещается на любом экране и на любом языке: кнопки не меньше 44px, одна строка от порога desktop', async ({ page }) => {
    test.setTimeout(120000)

    const desktop = 1248
    const widths = [320, 360, 414, 576, 768, 1024, desktop - 1, desktop, 1440]
    const problems = []

    for (const lang of languages) {
      await page.setViewportSize({ width: 1440, height: 900 })
      await enableBvi(page, { lang })

      for (const width of widths) {
        await page.setViewportSize({ width, height: width < 700 ? 800 : 900 })

        const toggle = page.locator('.bvi-menu-toggle')
        const collapsed = width < desktop

        if (collapsed && (await toggle.getAttribute('aria-expanded')) !== 'true') {
          await toggle.click()
        }

        await page.waitForFunction(() => document.getAnimations().length === 0)

        const report = await page.evaluate(() => {
          const panel = document.querySelector('.bvi-panel')
          const buttons = Array.from(panel.querySelectorAll('.bvi-menu .bvi-link')).filter(button => button.getBoundingClientRect().width > 0)
          const rows = new Set(Array.from(panel.querySelectorAll('.bvi-menu > .bvi-blocks > .bvi-block')).map(block => Math.round(block.getBoundingClientRect().top)))

          return {
            toggleVisible: getComputedStyle(panel.querySelector('.bvi-menu-toggle')).display !== 'none',
            rows: rows.size,
            overflow: document.documentElement.scrollWidth > window.innerWidth,
            outside: Array.from(panel.querySelectorAll('.bvi-block, .bvi-link')).filter(element => {
              const { left, right, width: elementWidth } = element.getBoundingClientRect()

              return elementWidth > 0 && (right > window.innerWidth + 0.5 || left < -0.5)
            }).length,
            small: buttons.filter(button => {
              const { height, width: buttonWidth } = button.getBoundingClientRect()

              return buttonWidth < 43.5 || height < 43.5
            }).length,
          }
        })

        const where = `${lang} ${width}px`

        if (report.toggleVisible !== collapsed) problems.push(`${where}: меню ${report.toggleVisible ? 'видно' : 'скрыто'}, а должно быть ${collapsed ? 'видно' : 'скрыто'}`)
        if (report.overflow) problems.push(`${where}: горизонтальная прокрутка`)
        if (report.outside) problems.push(`${where}: ${report.outside} элементов за краем экрана`)
        if (report.small) problems.push(`${where}: ${report.small} кнопок меньше 44px`)
        if (!collapsed && report.rows !== 1) problems.push(`${where}: группы в ${report.rows} строки, ожидалась одна: порог desktop надо поднять`)
      }

      await page.context().clearCookies()
    }

    expect(problems).toEqual([])
  })

  test('panelMenuOpen сразу показывает настройки без кнопки «Меню»', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 })
    await enableBvi(page, { panelMenuOpen: true })

    await expect(page.locator('.bvi-menu-toggle')).toBeHidden()
    await expect(page.locator('.bvi-font-size-plus')).toBeVisible()
    await expect(page.locator('.bvi-theme-black')).toBeVisible()
    await expect(page.locator('.bvi-images-grayscale')).toBeVisible()
    expect(await page.evaluate(() => document.cookie.includes('bvi_panelMenuOpen'))).toBe(false)
  })

  test('прячет группы за кнопкой «Меню» ниже брейкпоинта desktop', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await enableBvi(page)

    const toggle = page.locator('.bvi-menu-toggle')
    const blocks = page.locator('.bvi-menu > .bvi-blocks')

    await expect(toggle).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(blocks).toBeHidden()
    expect((await page.locator('.bvi-panel').boundingBox()).height).toBeLessThan(90)

    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(blocks).toBeVisible()

    await page.locator('.bvi-font-size-plus').click()
    await expect(blocks).toBeVisible()

    await openSettings(page)
    await expect(page.locator('.bvi-modal-content')).toBeInViewport()

    await page.setViewportSize({ width: 1280, height: 800 })
    await expect(toggle).toBeHidden()
    await expect(blocks).toBeVisible()
  })
})
