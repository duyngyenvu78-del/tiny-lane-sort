// Nền ngoài khung game trên màn rộng: quán phố nắng mờ với hai khung cửa vòm, tĩnh hoàn toàn.
export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <i className="pane" style={{ left: '6%' }} />
      <i className="pane" style={{ right: '6%' }} />
    </div>
  );
}
