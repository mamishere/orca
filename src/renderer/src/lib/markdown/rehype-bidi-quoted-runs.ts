import type { Element, ElementContent, Root } from 'hast'
import { RTL_LETTER_PATTERN } from '../../../../shared/text/first-strong-text-direction'
import { latinQuotedRuns } from '../../../../shared/text/ltr-quoted-runs'

const PROSE_TAGS = new Set(['p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'th', 'td', 'summary'])
const LITERAL_TAGS = new Set(['pre', 'code', 'kbd', 'samp', 'math', 'svg', 'script', 'style'])

function isList(node: Element): boolean {
  return node.tagName === 'ul' || node.tagName === 'ol'
}

function proseText(node: ElementContent): string {
  if (node.type === 'text') {
    return node.value
  }
  if (node.type !== 'element' || LITERAL_TAGS.has(node.tagName) || isList(node)) {
    return ''
  }
  return node.children.map(proseText).join('')
}

function wrapQuotes(node: Element): void {
  const children: ElementContent[] = []
  for (const child of node.children) {
    if (child.type === 'element') {
      if (!LITERAL_TAGS.has(child.tagName) && !isList(child)) {
        wrapQuotes(child)
      }
      children.push(child)
      continue
    }
    const runs = child.type === 'text' ? latinQuotedRuns(child.value) : []
    if (child.type !== 'text' || runs.length === 0) {
      children.push(child)
      continue
    }
    let at = 0
    for (const [start, end] of runs) {
      if (start > at) {
        children.push({ type: 'text', value: child.value.slice(at, start) })
      }
      children.push({
        type: 'element',
        tagName: 'span',
        properties: { className: ['bidi-ltr-run'] },
        children: [{ type: 'text', value: child.value.slice(start, end) }]
      })
      at = end
    }
    if (at < child.value.length) {
      children.push({ type: 'text', value: child.value.slice(at) })
    }
  }
  node.children = children
}

/** In Persian prose an English quotation is isolated left to right, so its closing punctuation stays beside it. */
export function rehypeBidiQuotedRuns(): (tree: Root) => void {
  return (tree) => {
    function visit(node: Root | Element): void {
      if (node.type === 'element') {
        if (LITERAL_TAGS.has(node.tagName)) {
          return
        }
        if (PROSE_TAGS.has(node.tagName) && RTL_LETTER_PATTERN.test(proseText(node))) {
          wrapQuotes(node)
        }
      }
      for (const child of node.children) {
        if (child.type === 'element') {
          visit(child)
        }
      }
    }
    visit(tree)
  }
}
