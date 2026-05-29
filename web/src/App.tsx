import { useEffect } from 'react';
import { useStore } from './store.js';
import TopBar from './components/TopBar.js';
import Nav from './components/Nav.js';
import NodeHeader from './components/NodeHeader.js';

export default function App() {
  const loadList = useStore((s) => s.loadList);

  useEffect(() => {
    loadList();
  }, [loadList]);

  return (
    <div className="app">
      <TopBar />
      <div className="body">
        <Nav />
        <section className="main">
          <NodeHeader />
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
