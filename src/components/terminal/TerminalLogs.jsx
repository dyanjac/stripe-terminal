import { useState } from 'react';

const TerminalLogs = ({ logs, onClear }) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section className={`terminal-logs glass ${collapsed ? 'collapsed' : ''}`}>
      <div className="logs-header">
        <span>Actividad del Sistema</span>
        <div className="logs-actions">
          <button className="secondary logs-toggle" onClick={onClear}>Limpiar</button>
          <button className="secondary logs-toggle" onClick={() => setCollapsed((prev) => !prev)}>
            {collapsed ? 'Mostrar' : 'Ocultar'}
          </button>
        </div>
      </div>
      {!collapsed && (
        <div className="logs-body">
          {logs.length === 0 && <p className="empty-logs">Sin actividad reciente...</p>}
          {logs.map((log) => (
            <div key={log.id} className={`log-entry ${log.type}`}>
              <span className="log-time">[{log.time}]</span>
              <span className="log-message">{log.msg}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default TerminalLogs;

