export default function TopBar() {
  return (
    <div className="topbar">
      <div className="logo">Note<span className="dot">pod</span></div>
      <div className="pill ghost">🎯 Today Focus <span className="tag">后续</span></div>
      <div className="spacer" />
      <div className="pill">⚙ 存储路径：~/notepod</div>
    </div>
  );
}
