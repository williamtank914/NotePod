import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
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
      Markdown,
      Placeholder.configure({ placeholder }),
    ],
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
