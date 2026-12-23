export function Signal({ x }: { x: number }) {
  return (
    <>
      <div className="conduit">
        <div style={{ width: x }} />
      </div>
      <div className="photon" style={{ left: x }} />
    </>
  );
}
