import { useEffect } from 'react';
import { useStore } from './store.js';
import TopBar from './components/TopBar.js';
import Nav from './components/Nav.js';
import NodeHeader from './components/NodeHeader.js';
import DetailLeft from './components/DetailLeft.js';
import DetailRight from './components/DetailRight.js';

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
            <DetailLeft />
            <DetailRight />
          </div>
        </section>
      </div>
    </div>
  );
}
