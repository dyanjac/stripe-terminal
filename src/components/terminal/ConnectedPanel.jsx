import PaymentIntentForm from './PaymentIntentForm';

const ConnectedPanel = ({
  connectedReader,
  showPaymentIntentForm,
  paymentIntentDraft,
  hasValidCents,
  centsValue,
  formattedAmountPreview,
  onSubmitPaymentIntent,
  onCancelPaymentIntent,
  onAmountChange,
  onAmountBlur,
  onCurrencyChange,
  onOpenPaymentIntent,
  onDisconnect,
}) => {
  const batteryLevel = connectedReader?.battery_level;
  const batteryText = typeof batteryLevel === 'number' ? `${Math.round(batteryLevel * 100)}%` : 'N/D';

  return (
    <div className="connected-info">
      <div className="info-card glass">
        <p><strong>Lector:</strong> {connectedReader?.label}</p>
        <p><strong>Batería:</strong> {batteryText}</p>

        {showPaymentIntentForm ? (
          <PaymentIntentForm
            paymentIntentDraft={paymentIntentDraft}
            hasValidCents={hasValidCents}
            centsValue={centsValue}
            formattedAmountPreview={formattedAmountPreview}
            onSubmit={onSubmitPaymentIntent}
            onCancel={onCancelPaymentIntent}
            onAmountChange={onAmountChange}
            onAmountBlur={onAmountBlur}
            onCurrencyChange={onCurrencyChange}
          />
        ) : (
          <button onClick={onOpenPaymentIntent}>Procesar Pago</button>
        )}

        <button className="secondary" onClick={onDisconnect}>Desconectar</button>
      </div>
    </div>
  );
};

export default ConnectedPanel;

