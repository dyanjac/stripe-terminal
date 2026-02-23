import { useStripeTerminal } from '../../hooks/useStripeTerminal';
import ConnectedPanel from './ConnectedPanel';
import ProfileSelector from './ProfileSelector';
import ReaderList from './ReaderList';
import TerminalHeader from './TerminalHeader';
import TerminalLogs from './TerminalLogs';
import '../TerminalSimulado.css';

const TerminalPOS = () => {
  const {
    status,
    readers,
    connectedReader,
    logs,
    paymentResult,
    profileKey,
    showPaymentIntentForm,
    paymentIntentDraft,
    centsValue,
    hasValidCents,
    formattedAmountPreview,
    clearLogs,
    changeProfile,
    discoverReaders,
    connectToReader,
    disconnect,
    openPaymentIntentForm,
    cancelPaymentIntentForm,
    updatePaymentIntentDraft,
    updateAmountFromDisplay,
    normalizeAmountDisplay,
    confirmPaymentIntent,
    prepareNextPayment,
  } = useStripeTerminal();

  return (
    <div className="terminal-container glass">
      <TerminalHeader status={status} />

      <main className="terminal-content">
        <section className="controls">
          <ProfileSelector profileKey={profileKey} onChange={changeProfile} />

          {status === 'listo' && (
            <button onClick={discoverReaders}>Buscar Lectores</button>
          )}

          {status === 'lectores_encontrados' && (
            <ReaderList
              readers={readers}
              onConnect={connectToReader}
              onRefresh={discoverReaders}
            />
          )}

          {status === 'conectado' && (
            <ConnectedPanel
              connectedReader={connectedReader}
              showPaymentIntentForm={showPaymentIntentForm}
              paymentIntentDraft={paymentIntentDraft}
              hasValidCents={hasValidCents}
              centsValue={centsValue}
              formattedAmountPreview={formattedAmountPreview}
              onSubmitPaymentIntent={confirmPaymentIntent}
              onCancelPaymentIntent={cancelPaymentIntentForm}
              onAmountChange={updateAmountFromDisplay}
              onAmountBlur={normalizeAmountDisplay}
              onCurrencyChange={(value) => updatePaymentIntentDraft('currency', value)}
              onOpenPaymentIntent={openPaymentIntentForm}
              onDisconnect={disconnect}
            />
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
              <button className="secondary" onClick={prepareNextPayment}>Nuevo Pago</button>
            </div>
          )}
        </section>
      </main>

      <TerminalLogs logs={logs} onClear={clearLogs} />
    </div>
  );
};

export default TerminalPOS;
