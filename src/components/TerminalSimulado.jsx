import React, { useState, useEffect, useCallback, useRef } from 'react';
import { loadStripeTerminal } from '@stripe/terminal-js';
import { DEFAULT_TERMINAL_PROFILE, terminalProfiles, terminalProfilesByKey } from '../config/terminalProfiles';
import './TerminalSimulado.css';

const LAST_READER_KEY = 'stripe_terminal_last_reader';
const PROFILE_STORAGE_KEY = 'stripe_terminal_profile';
const IS_DEV = import.meta.env.DEV;

const TerminalSimulado = () => {
    const [terminal, setTerminal] = useState(null);
    const [status, setStatus] = useState('inicializando'); // inicializando, listo, buscando, conectado, procesando, completado
    const [readers, setReaders] = useState([]);
    const [connectedReader, setConnectedReader] = useState(null);
    const [logs, setLogs] = useState([]);
    const [logsCollapsed, setLogsCollapsed] = useState(false);
    const [paymentResult, setPaymentResult] = useState(null);
    const [showPaymentIntentForm, setShowPaymentIntentForm] = useState(false);
    const [paymentIntentDraft, setPaymentIntentDraft] = useState({
        amount: '1000',
        amountDisplay: '10.00',
        currency: 'usd',
    });
    const [profileKey, setProfileKey] = useState(() => {
        try {
            const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
            if (saved && terminalProfilesByKey[saved]) return saved;
        } catch {
            // ignore localStorage errors
        }
        return DEFAULT_TERMINAL_PROFILE;
    });
    const terminalInitialized = useRef(false);
    const activeProfile = terminalProfilesByKey[profileKey] || terminalProfilesByKey[DEFAULT_TERMINAL_PROFILE];

    const getDiscoverConfig = useCallback((profile) => {
        if (profile?.simulated) return { simulated: true };
        return { discoveryMethod: profile?.discoveryMethod };
    }, []);

    const getConnectConfig = useCallback((profile) => {
        if (profile?.locationId) return { locationId: profile.locationId };
        return undefined;
    }, []);

    // Helper para logs
    const addLog = useCallback((msg, type = 'info') => {
        setLogs(prev => [{ id: Date.now(), msg, type, time: new Date().toLocaleTimeString() }, ...prev].slice(0, 50));
    }, []);

    const clearLogs = useCallback(() => {
        setLogs([]);
    }, []);

    const saveLastReader = useCallback((reader) => {
        try {
            const payload = {
                id: reader?.id ?? null,
                serial_number: reader?.serial_number ?? null,
                label: reader?.label ?? null,
                profileKey,
            };
            localStorage.setItem(LAST_READER_KEY, JSON.stringify(payload));
        } catch {
            addLog('No se pudo guardar el último lector.', 'warning');
        }
    }, [addLog, profileKey]);

    const changeProfile = useCallback((nextProfileKey) => {
        if (!terminalProfilesByKey[nextProfileKey]) return;
        setProfileKey(nextProfileKey);

        try {
            localStorage.setItem(PROFILE_STORAGE_KEY, nextProfileKey);
        } catch {
            addLog('No se pudo persistir el perfil seleccionado.', 'warning');
        }

        setReaders([]);
        setStatus((prev) => (prev === 'conectado' || prev === 'procesando' || prev === 'completado' ? prev : 'listo'));
        addLog(`Perfil activo: ${terminalProfilesByKey[nextProfileKey].label}`, 'info');
    }, [addLog]);

    const tryAutoReconnect = useCallback(async (instance) => {
        try {
            const raw = localStorage.getItem(LAST_READER_KEY);
            if (!raw) {
                setStatus('listo');
                return;
            }

            let savedReader = null;
            try {
                savedReader = JSON.parse(raw);
            } catch {
                localStorage.removeItem(LAST_READER_KEY);
                addLog('No se pudo leer el lector guardado. Se limpió localStorage.', 'warning');
                setStatus('listo');
                return;
            }

            if (!savedReader?.serial_number) {
                addLog('Auto-reconexión: no hay serial_number guardado.', 'warning');
                setStatus('listo');
                return;
            }

            setStatus('buscando');
            addLog(`Intentando auto-reconexión con perfil ${activeProfile.label}...`, 'process');

            const discoverConfig = getDiscoverConfig(activeProfile);
            const { discoveredReaders, error } = await instance.discoverReaders(discoverConfig);
            if (error) {
                addLog('Auto-reconexión: error al descubrir lectores: ' + error.message, 'error');
                setStatus('listo');
                return;
            }

            const list = discoveredReaders ?? [];
            setReaders(list);

            const match = list.find((reader) => reader.serial_number === savedReader.serial_number);

            if (!match) {
                addLog('Auto-reconexión: lector guardado no encontrado por serial_number.', 'warning');
                setStatus('listo');
                return;
            }

            setStatus('conectando');
            const connectConfig = getConnectConfig(activeProfile);
            const { reader: connected, error: connectError } = connectConfig
                ? await instance.connectReader(match, connectConfig)
                : await instance.connectReader(match);

            if (connectError) {
                addLog('Auto-reconexión fallida: ' + connectError.message, 'error');
                setStatus('listo');
                return;
            }

            setConnectedReader(connected);
            setStatus('conectado');
            saveLastReader(connected);
            addLog('Auto-reconexión exitosa.', 'success');

            if (IS_DEV && activeProfile.simulated) {
                instance.setSimulatorConfiguration({
                    testCardNumber: '4242424242424242',
                });
                addLog('Simulador configurado con tarjeta de prueba 4242...', 'info');
            }
        } catch (err) {
            addLog('Auto-reconexión: error inesperado: ' + (err?.message || err), 'error');
            setStatus('listo');
        }
    }, [activeProfile, addLog, getConnectConfig, getDiscoverConfig, saveLastReader]);

    const disconnect = useCallback(async () => {
        if (!terminal) return;

        try {
            await terminal.disconnectReader();
        } catch (err) {
            addLog('Error al desconectar: ' + (err?.message || err), 'error');
        } finally {
            localStorage.removeItem(LAST_READER_KEY);
            setConnectedReader(null);
            setReaders([]);
            setPaymentResult(null);
            setShowPaymentIntentForm(false);
            setStatus('listo');
            addLog('Lector desconectado. Listo para buscar lectores.', 'info');
        }
    }, [terminal, addLog]);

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
                        setShowPaymentIntentForm(false);
                        setStatus('listo');
                    },
                });

                setTerminal(instance);
                addLog('Terminal inicializada correctamente.', 'success');
                await tryAutoReconnect(instance);
            } catch (err) {
                addLog('Error al inicializar Terminal: ' + err.message, 'error');
                setStatus('error');
            }
        };

        init();
    }, [addLog, tryAutoReconnect]);

    // 2. Descubrir lectores por perfil
const discoverReaders = async () => {
  if (!terminal) return;
  setStatus('buscando');
  addLog(`Buscando lectores (${activeProfile.label})...`, 'process');

  try {
    const result = await terminal.discoverReaders(getDiscoverConfig(activeProfile));

    // OJO: propiedad correcta
    const { discoveredReaders, error } = result;

    if (error) {
      addLog('Error al buscar lectores: ' + error.message, 'error');
      setStatus('listo');
      return;
    }

    const list = discoveredReaders ?? [];
    if (list.length === 0) {
      addLog('No se encontraron lectores.', 'warning');
      setStatus('listo');
      return;
    }

    setReaders(list);
    addLog(`Se encontraron ${list.length} lectores.`, 'success');
    setStatus('lectores_encontrados');
  } catch (err) {
    addLog('Error inesperado: ' + (err?.message || err), 'error');
    setStatus('listo');
  }
};

    // 3. Conectar a un lector
    const connectToReader = async (reader) => {
        if (!terminal) return;
        setStatus('conectando');
        addLog(`Conectando a ${reader.label}...`, 'process');

        try {
            const connectConfig = getConnectConfig(activeProfile);
            const { reader: connected, error } = connectConfig
                ? await terminal.connectReader(reader, connectConfig)
                : await terminal.connectReader(reader);

            if (error) {
                addLog('Error al conectar: ' + error.message, 'error');
                setStatus('lectores_encontrados');
            } else {
                setConnectedReader(connected);
                setStatus('conectado');
                saveLastReader(connected);
                addLog('Lector conectado con éxito.', 'success');

                // 4. Configurar Simulador (Card Present simulation)
                if (IS_DEV && activeProfile.simulated) {
                    terminal.setSimulatorConfiguration({
                        testCardNumber: '4242424242424242',
                    });
                    addLog('Simulador configurado con tarjeta de prueba 4242...', 'info');
                }
            }
        } catch (err) {
            addLog('Error inesperado al conectar: ' + err.message, 'error');
            setStatus('lectores_encontrados');
        }
    };

    const batteryLevel = connectedReader?.battery_level;
    const batteryText = typeof batteryLevel === 'number'
        ? `${Math.round(batteryLevel * 100)}%`
        : 'N/D';

    const openPaymentIntentForm = useCallback(() => {
        setPaymentResult(null);
        setShowPaymentIntentForm(true);
        addLog('Edita y confirma los datos de la intención de pago.', 'info');
    }, [addLog]);

    const cancelPaymentIntentForm = useCallback(() => {
        setShowPaymentIntentForm(false);
        addLog('Edición de intención de pago cancelada.', 'warning');
    }, [addLog]);

    const updatePaymentIntentDraft = useCallback((field, value) => {
        setPaymentIntentDraft((prev) => ({
            ...prev,
            [field]: value,
        }));
    }, []);

    const updateAmountFromDisplay = useCallback((value) => {
        const normalized = value.replace(',', '.').replace(/[^\d.]/g, '');
        const firstDot = normalized.indexOf('.');
        const cleaned = firstDot === -1
            ? normalized
            : `${normalized.slice(0, firstDot + 1)}${normalized.slice(firstDot + 1).replace(/\./g, '')}`;

        const parsed = Number.parseFloat(cleaned);
        const cents = Number.isFinite(parsed) ? String(Math.round(parsed * 100)) : '';

        setPaymentIntentDraft((prev) => ({
            ...prev,
            amountDisplay: cleaned,
            amount: cents,
        }));
    }, []);

    const normalizeAmountDisplay = useCallback(() => {
        setPaymentIntentDraft((prev) => {
            const parsed = Number.parseFloat(prev.amountDisplay);
            if (!Number.isFinite(parsed)) return prev;
            return {
                ...prev,
                amountDisplay: parsed.toFixed(2),
            };
        });
    }, []);

    // 5. Flujo de Pago
    const startPaymentFlow = async ({ amount, currency }) => {
        if (!terminal || !connectedReader) return;

        const parsedAmount = Number.parseInt(amount, 10);
        const normalizedCurrency = String(currency || '').trim().toLowerCase();

        if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
            addLog('Monto inválido. Ingresa un valor mayor a 0.', 'error');
            return;
        }

        if (!normalizedCurrency) {
            addLog('Moneda inválida. Ingresa una moneda como "usd".', 'error');
            return;
        }

        setShowPaymentIntentForm(false);
        setStatus('procesando');
        setPaymentResult(null);
        addLog(`Iniciando flujo de pago (${parsedAmount} ${normalizedCurrency})...`, 'process');

        try {
            // a) Crear PaymentIntent en Backend
            addLog('Creando PaymentIntent en backend...', 'process');
            const response = await fetch('/api/payments/create_intent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ amount: parsedAmount, currency: normalizedCurrency })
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

    const confirmPaymentIntent = async (event) => {
        event.preventDefault();
        await startPaymentFlow(paymentIntentDraft);
    };

    const centsValue = Number.parseInt(paymentIntentDraft.amount, 10);
    const hasValidCents = Number.isInteger(centsValue) && centsValue >= 0;
    const currencyCode = String(paymentIntentDraft.currency || 'usd').trim().toUpperCase();
    let formattedAmountPreview = '--';
    if (hasValidCents) {
        try {
            formattedAmountPreview = new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: currencyCode || 'USD',
            }).format(centsValue / 100);
        } catch {
            formattedAmountPreview = `${(centsValue / 100).toFixed(2)} ${currencyCode || 'USD'}`;
        }
    }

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
                    {IS_DEV && (
                        <div className="profile-selector glass">
                            <label htmlFor="terminalProfile">Perfil de terminal</label>
                            <select
                                id="terminalProfile"
                                value={profileKey}
                                onChange={(event) => changeProfile(event.target.value)}
                            >
                                {terminalProfiles.map((profile) => (
                                    <option key={profile.key} value={profile.key}>
                                        {profile.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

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
                                <p><strong>Lector:</strong> {connectedReader?.label}</p>
                                <p><strong>Batería:</strong> {batteryText}</p>
                                {showPaymentIntentForm ? (
                                    <form className="payment-intent-form" onSubmit={confirmPaymentIntent}>
                                        <div className="form-row">
                                            <label htmlFor="amount">Monto (centavos)</label>
                                            <input
                                                id="amount"
                                                type="text"
                                                inputMode="decimal"
                                                placeholder="0.00"
                                                value={paymentIntentDraft.amountDisplay}
                                                onChange={(e) => updateAmountFromDisplay(e.target.value)}
                                                onBlur={normalizeAmountDisplay}
                                            />
                                            <small className="amount-preview">
                                                {hasValidCents
                                                    ? `Monto: ${formattedAmountPreview} | Interno: ${centsValue} centavos`
                                                    : 'Ingresa un monto válido. Ejemplo: 300 o 300.00'}
                                            </small>
                                        </div>
                                        <div className="form-row">
                                            <label htmlFor="currency">Moneda</label>
                                            <input
                                                id="currency"
                                                type="text"
                                                maxLength={10}
                                                value={paymentIntentDraft.currency}
                                                onChange={(e) => updatePaymentIntentDraft('currency', e.target.value)}
                                            />
                                        </div>
                                        <div className="form-actions">
                                            <button type="submit">Confirmar y Procesar Pago</button>
                                            <button type="button" className="secondary" onClick={cancelPaymentIntentForm}>
                                                Cancelar
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                    <button onClick={openPaymentIntentForm}>Procesar Pago</button>
                                )}
                                <button className="secondary" onClick={disconnect}>Desconectar</button>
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
            </main>

            <section className={`terminal-logs glass ${logsCollapsed ? 'collapsed' : ''}`}>
                <div className="logs-header">
                    <span>Actividad del Sistema</span>
                    <div className="logs-actions">
                        <button
                            className="secondary logs-toggle"
                            onClick={clearLogs}
                        >
                            Limpiar
                        </button>
                        <button
                            className="secondary logs-toggle"
                            onClick={() => setLogsCollapsed((prev) => !prev)}
                        >
                            {logsCollapsed ? 'Mostrar' : 'Ocultar'}
                        </button>
                    </div>
                </div>
                {!logsCollapsed && (
                    <div className="logs-body">
                        {logs.length === 0 && <p className="empty-logs">Sin actividad reciente...</p>}
                        {logs.map(log => (
                            <div key={log.id} className={`log-entry ${log.type}`}>
                                <span className="log-time">[{log.time}]</span>
                                <span className="log-message">{log.msg}</span>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
};

export default TerminalSimulado;
