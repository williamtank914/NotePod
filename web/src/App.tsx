import { useEffect } from 'react';
import { useStore } from './store.js';
import TopBar from './components/TopBar.js';

export default function App() {
  const loadList = useStore((s) => s.loadList);

  useEffect(() => {
    loadList();
  }, [loadList]);

  return (
    <div className="app">
      <TopBar />
      <div className="body">
        <aside className="nav">
          <div className="nav-section-title">Projects</div>
        </aside>
        <section className="main">
          <div className="node-header">
            {/* placeholder — filled by Task 13 */}
          </div>
          <div className="detail">
            <div className="detail-col left">
              Node 详情·左
            </div>
            <div className="detail-col right">
              Node 详情·右
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
