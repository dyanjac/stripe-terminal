const ReaderList = ({ readers, onConnect, onRefresh }) => {
  return (
    <div className="reader-list">
      <h3>Selecciona un lector</h3>
      {readers.map((reader) => (
        <div key={reader.id} className="reader-item glass" onClick={() => onConnect(reader)}>
          <span>{reader.label}</span>
          <small>{reader.serial_number}</small>
        </div>
      ))}
      <button className="secondary" onClick={onRefresh}>Actualizar</button>
    </div>
  );
};

export default ReaderList;

