import React, { useState, useEffect, useCallback, useRef } from 'react';
import { loadStripeTerminal } from '@stripe/terminal-js';
import './TerminalSimulado.css';

const TerminalSimulado = () => {
    const [terminal, setTerminal] = useState(null);
    const [status, setStatus] = useState('inicializando'); // inicializando, listo, buscando, conectado, procesando, completado
    const [readers, setReaders] = useState([]);
    const [connectedReader, setConnectedReader] = useState(null);
    const [logs, setLogs] = useState([]);
    const [paymentResult, setPaymentResult] = useState(null);
    const terminalInitialized = useRef(false);

    // Helper para logs
    const addLog = useCallback((msg, type = 'info') => {
        setLogs(prev => [{ id: Date.now(), msg, type, time: new Date().toLocaleTimeString() }, ...prev].slice(0, 50));
    }, []);

    // 1. Inicializar Stripe Terminal
    useEffect(() => {
        if (terminalInitialized.current) return;
        terminalInitialized.current = true;

        const init = async () => {
            try {
                const StripeTerminal = await loadStripeTerminal();

                const instance = StripeTerminal.create({
                    onFetchConnectionToken: async () => {
                        addLog('Obteniendo Connection Token del backend...', 'process');
                        const response = await fetch('/api/terminal/connection_token', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' }
                        });
                        const data = await response.json();
                        if (!data.secret) throw new Error('No se recibió el secret del backend');
                        addLog('Connection Token obtenido.', 'success');
                        return data.secret;
                    },
                    onUnexpectedReaderDisconnect: () => {
                        addLog('Lector desconectado inesperadamente', 'error');
                        setConnectedReader(null);
                        setStatus('listo');
                    },
                });

                setTerminal(instance);
                setStatus('listo');
                addLog('Terminal inicializada correctamente.', 'success');
            } catch (err) {
                addLog('Error al inicializar Terminal: ' + err.message, 'error');
                setStatus('error');
            }
        };

        init();
    }, [addLog]);

    // 2. Descubrir lectores simulados
    const discoverReaders = async () => {
        if (!terminal) return;
        setStatus('buscando');
        addLog('Buscando lectores simulados...', 'process');

        try {
            const config = { simulated: true };
            const { readers, error } = await terminal.discoverReaders(config);

            if (error) {
                addLog('Error al buscar lectores: ' + error.message, 'error');
                setStatus('listo');
            } else if (readers.length === 0) {
                addLog('No se encontraron lectores.', 'warning');
                setStatus('listo');
            } else {
                setReaders(readers);
                addLog(`Se encontraron ${readers.length} lectores.`, 'success');
                setStatus('lectores_encontrados');
            }
        } catch (err) {
            addLog('Error inesperado: ' + err.message, 'error');
            setStatus('listo');
        }
    };

    // 3. Conectar a un lector
    const connectToReader = async (reader) => {
        setStatus('conectando');
        addLog(`Conectando a ${reader.label}...`, 'process');

        try {
            const { reader: connected, error } = await terminal.connectReader(reader);

            if (error) {
                addLog('Error al conectar: ' + error.message, 'error');
                setStatus('lectores_encontrados');
            } else {
                setConnectedReader(connected);
                setStatus('conectado');
                addLog('Lector conectado con éxito.', 'success');

                // 4. Configurar Simulador (Card Present simulation)
                terminal.setSimulatorConfiguration({
                    testCardNumber: "4242424242424242",
                });
                addLog('Simulador configurado con tarjeta de prueba 4242...', 'info');
            }
        } catch (err) {
            addLog('Error inesperado al conectar: ' + err.message, 'error');
            setStatus('lectores_encontrados');
        }
    };

    // 5. Flujo de Pago
    const startPaymentFlow = async () => {
        if (!terminal || !connectedReader) return;
        setStatus('procesando');
        setPaymentResult(null);
        addLog('Iniciando flujo de pago...', 'process');

        try {
            // a) Crear PaymentIntent en Backend
            addLog('Creando PaymentIntent en backend...', 'process');
            const response = await fetch('/api/payments/create_intent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ amount: 1000, currency: 'usd' }) // Ejemplo: $10.00
            });
            const { clientSecret } = await response.json();

            if (!clientSecret) throw new Error('No se recibió clientSecret del backend');
            addLog('PaymentIntent creado.', 'success');

            // b) Capturar Método de Pago (Collect)
            addLog('Esperando a que el usuario inserte/acerque tarjeta (SIMULADO)...', 'info');
            const collectResult = await terminal.collectPaymentMethod(clientSecret);

            if (collectResult.error) {
                throw new Error('Error al capturar método: ' + collectResult.error.message);
            }
            addLog('Método de pago capturado.', 'success');

            // c) Procesar Pago
            addLog('Confirmando pago...', 'process');
            const processResult = await terminal.processPayment(collectResult.paymentIntent);

            if (processResult.error) {
                throw new Error('Error al procesar pago: ' + processResult.error.message);
            }

            addLog('¡Pago procesado con éxito!', 'success');
            setPaymentResult(processResult.paymentIntent);
            setStatus('completado');
        } catch (err) {
            addLog('Error en el pago: ' + err.message, 'error');
            setStatus('conectado');
        }
    };

    return (
        <div className="terminal-container glass">
            <header className="terminal-header">
                <h1>Stripe Terminal POS</h1>
                <div className={`status-badge ${status}`}>
                    {status.replace('_', ' ').toUpperCase()}
                </div>
            </header>

            <main className="terminal-content">
                <section className="controls">
                    {status === 'listo' && (
                        <button onClick={discoverReaders}>Buscar Lectores</button>
                    )}

                    {status === 'lectores_encontrados' && (
                        <div className="reader-list">
                            <h3>Selecciona un lector</h3>
                            {readers.map(r => (
                                <div key={r.id} className="reader-item glass" onClick={() => connectToReader(r)}>
                                    <span>{r.label}</span>
                                    <small>{r.serial_number}</small>
                                </div>
                            ))}
                            <button className="secondary" onClick={discoverReaders}>Actualizar</button>
                        </div>
                    )}

                    {status === 'conectado' && (
                        <div className="connected-info">
                            <div className="info-card glass">
                                <p><strong>Lector:</strong> {connectedReader.label}</p>
                                <p><strong>Batería:</strong> {Math.round(connectedReader.battery_level * 100)}%</p>
                                <button onClick={startPaymentFlow}>Procesar Pago $10.00</button>
                            </div>
                        </div>
                    )}

                    {status === 'procesando' && (
                        <div className="processing-state">
                            <div className="spinner"></div>
                            <p>Esperando interacción en el lector...</p>
                        </div>
                    )}

                    {status === 'completado' && (
                        <div className="success-state">
                            <div className="check-icon">✓</div>
                            <h3>Pago Exitoso</h3>
                            <p>ID: {paymentResult.id}</p>
                            <button className="secondary" onClick={() => setStatus('conectado')}>Nuevo Pago</button>
                        </div>
                    )}
                </section>

                <section className="terminal-logs glass">
                    <div className="logs-header">Actividad del Sistema</div>
                    <div className="logs-body">
                        {logs.length === 0 && <p className="empty-logs">Sin actividad reciente...</p>}
                        {logs.map(log => (
                            <div key={log.id} className={`log-entry ${log.type}`}>
                                <span className="log-time">[{log.time}]</span>
                                <span className="log-message">{log.msg}</span>
                            </div>
                        ))}
                    </div>
                </section>
            </main>
        </div>
    );
};

export default TerminalSimulado;
