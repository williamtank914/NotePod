import { useState, useEffect } from 'react';
import { api } from '../api.js';

export default function TopBar() {
  const [root, setRoot] = useState('~/notepod');

  useEffect(() => {
    api.info().then(({ root: r }) => setRoot(r)).catch(() => {/* keep fallback */});
  }, []);

  return (
    <div className="topbar">
      <div className="logo">Nier<span className="dot">Pod</span></div>
      <div className="pill ghost">🎯 Today Focus <span className="tag">后续</span></div>
      <div className="spacer" />
      <div className="pill">⚙ 存储路径：{root}</div>
    </div>
  );
}
