const PaymentIntentForm = ({
  paymentIntentDraft,
  hasValidCents,
  centsValue,
  formattedAmountPreview,
  onSubmit,
  onCancel,
  onAmountChange,
  onAmountBlur,
  onCurrencyChange,
}) => {
  return (
    <form className="payment-intent-form" onSubmit={onSubmit}>
      <div className="form-row">
        <label htmlFor="amount">Monto (centavos)</label>
        <input
          id="amount"
          type="text"
          inputMode="decimal"
          placeholder="0.00"
          value={paymentIntentDraft.amountDisplay}
          onChange={(e) => onAmountChange(e.target.value)}
          onBlur={onAmountBlur}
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
          onChange={(e) => onCurrencyChange(e.target.value)}
        />
      </div>

      <div className="form-actions">
        <button type="submit">Confirmar y Procesar Pago</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
};

export default PaymentIntentForm;

