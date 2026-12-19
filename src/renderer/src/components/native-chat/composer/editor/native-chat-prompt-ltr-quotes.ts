import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { ltrQuotedRuns } from '../../../../../../shared/text/ltr-quoted-runs'

const MAX_DOC_SIZE = 20_000

/** An English quote inside a Persian paragraph reads left to right as a unit, trailing punctuation included. */
export const NativeChatPromptLtrQuotes = Extension.create({
  name: 'nativeChatPromptLtrQuotes',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('nativeChatPromptLtrQuotes'),
        props: {
          decorations: ({ doc }) => {
            if (doc.content.size > MAX_DOC_SIZE) {
              return null
            }
            const decorations: Decoration[] = []
            doc.descendants((node, pos) => {
              if (node.type.name === 'paragraph') {
                const text = node.textContent
                // Only plain-text paragraphs map offsets to positions one to one.
                if (node.childCount === 1 && node.firstChild?.isText) {
                  for (const [start, end] of ltrQuotedRuns(text)) {
                    decorations.push(
                      Decoration.inline(pos + 1 + start, pos + 1 + end, {
                        class: 'bidi-ltr-run'
                      })
                    )
                  }
                }
                return false
              }
              return true
            })
            return decorations.length > 0 ? DecorationSet.create(doc, decorations) : null
          }
        }
      })
    ]
  }
})
