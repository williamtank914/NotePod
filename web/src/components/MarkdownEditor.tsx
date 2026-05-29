import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import { Markdown } from 'tiptap-markdown';

interface Props {
  content: string;
  onChange: (md: string) => void;
  className?: string;
  placeholder?: string;
  withToolbar?: boolean;
}

export default function MarkdownEditor({ content, onChange, className, placeholder, withToolbar }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: false }), // MANDATORY: headings disabled (## ### are structural delimiters)
      // Auto-detect URLs while typing/pasting and turn them into clickable links.
      // tiptap-markdown serializes the link mark as [text](href), so URLs land in
      // project.md in proper markdown-link format (requirement: 链接格式).
      Link.configure({
        openOnClick: true,
        autolink: true,
        linkOnPaste: true,
        protocols: ['http', 'https', 'mailto'],
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      }),
      Markdown,
      Placeholder.configure({ placeholder }),
    ],
    editorProps: {
      // Let Cmd/Ctrl-click (or plain click via openOnClick) open links in a new tab.
      handleClickOn(_view, _pos, _node, _nodePos, event) {
        const a = (event.target as HTMLElement | null)?.closest('a');
        const href = a?.getAttribute('href');
        if (href && (event.metaKey || event.ctrlKey)) {
          window.open(href, '_blank', 'noopener,noreferrer');
          return true;
        }
        return false;
      },
    },
    content,
    onUpdate: ({ editor: e }) => onChange(e.storage.markdown.getMarkdown()),
  });

  return (
    <div>
      {withToolbar && editor && (
        <div className="toolbar">
          <button
            title="加粗"
            onMouseDown={(ev) => { ev.preventDefault(); editor.chain().focus().toggleBold().run(); }}
          >
            <b>B</b>
          </button>
          <button
            title="斜体"
            onMouseDown={(ev) => { ev.preventDefault(); editor.chain().focus().toggleItalic().run(); }}
          >
            <i>I</i>
          </button>
          <button
            title="列表"
            onMouseDown={(ev) => { ev.preventDefault(); editor.chain().focus().toggleBulletList().run(); }}
          >
            ≣
          </button>
          <button
            title="代码"
            onMouseDown={(ev) => { ev.preventDefault(); editor.chain().focus().toggleCode().run(); }}
          >
            {'</>'}
          </button>
        </div>
      )}
      <EditorContent editor={editor} className={className} />
    </div>
  );
}
