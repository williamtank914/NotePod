import { useState, useEffect } from 'react';
import { api } from '../api.js';
import { useStore } from '../store.js';

export default function TopBar() {
  const [root, setRoot] = useState('~/notepod');
  const current = useStore((s) => s.current);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [raw, setRaw] = useState<{ path: string; content: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.info().then(({ root: r }) => setRoot(r)).catch(() => {/* keep fallback */});
  }, []);

  // Close the viewer on Esc while it's open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function openViewer() {
    setOpen(true);
    setCopied(false);
    if (!current) { setRaw(null); return; } // no project open → show storage root only
    setLoading(true);
    try {
      setRaw(await api.raw(current.id));
    } catch {
      setRaw({ path: '', content: '（读取文件失败）' });
    } finally {
      setLoading(false);
    }
  }

  async function copyContent() {
    if (!raw?.content) return;
    try {
      await navigator.clipboard?.writeText(raw.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {/* clipboard unavailable: ignore */}
  }

  return (
    <div className="topbar">
      <div className="logo">Nier<span className="dot">Pod</span></div>
      <div className="pill ghost">🎯 Today Focus <span className="tag">后续</span></div>
      <div className="spacer" />
      <div
        className="pill"
        title="点击查看当前项目的 project.md 原文"
        onClick={openViewer}
      >
        ⚙ 存储路径：{root}
      </div>

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span className="modal-path">
                {raw?.path || (current ? '加载中…' : root)}
              </span>
              <div className="modal-actions">
                {raw?.content && (
                  <button className="modal-btn" onClick={copyContent}>
                    {copied ? '已复制' : '复制'}
                  </button>
                )}
                <button className="modal-btn" onClick={() => setOpen(false)}>关闭</button>
              </div>
            </div>
            <pre className="modal-pre">
              {loading
                ? '加载中…'
                : current
                  ? raw?.content ?? ''
                  : `未打开任何项目。\n存储根目录：${root}`}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
