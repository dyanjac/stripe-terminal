const TerminalHeader = ({ status }) => {
  return (
    <header className="terminal-header">
      <h1>Stripe Terminal POS</h1>
      <div className={`status-badge ${status}`}>
        {status.replace('_', ' ').toUpperCase()}
      </div>
    </header>
  );
};

export default TerminalHeader;

